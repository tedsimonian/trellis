import type { TrellisEnv } from '@trellis/config';
import {
  dateOrderOf,
  type DateOrder,
  type ForecastReading,
  type GardenSpace,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { settledOnThePhone, synthesise, type GenerationContext } from '@trellis/task-engine';

import { cancelledLines, supersededLines, type StatusDiaryLines } from '../copy.js';
import { deliver, type DeliveryOutcome } from '../notify/deliver.js';
import { composeFrostInterrupt } from '../notify/interrupt.js';
import type { PushSender } from '../notify/push.js';
import { readPhoneAnswers } from '../read/answers.js';
import { candidateKey, readDecidedCandidates, type DecidedCandidate } from '../read/candidates.js';
import { readNotificationAnswers } from '../read/recipients.js';
import { WHOLE_RECORD, type CropFault } from '../read/space.js';
import type { EngineClient } from '../supabase.js';
import { promoteTasks, recordCandidates, type ApprovedCandidate } from '../write/promote.js';
import { setTaskStatus } from '../write/status.js';
import { assemblePass } from './assemble.js';
import { isStillOpen, judgeTheDay, type DayJudgment } from './judge.js';
import { cancellationsToFile, type Cancellation } from './cancellations.js';

export interface PassResult {
  readonly gardenSpaceId: string;
  readonly cancelled: readonly Cancellation[];
  readonly judged: readonly JudgedCandidate[];
  readonly released: readonly Task[];
  readonly interrupt: DeliveryOutcome | null;
  readonly skipped: readonly CropFault[];
}

interface RefusedRenders {
  readonly judged: readonly JudgedCandidate[];
  readonly skipped: readonly CropFault[];
}

function cropSlugOf(space: GardenSpace, candidate: TaskCandidate): string {
  const planting = space.plantings.find((row) => row.id === candidate.planting_id);
  return planting?.crop_slug ?? 'no crop';
}

function faultOf(space: GardenSpace, candidate: TaskCandidate, error: unknown): CropFault {
  return {
    slug: cropSlugOf(space, candidate),
    field: candidate.justification.crop_fields.join(', ') || WHOLE_RECORD,
    error: error instanceof Error ? error.message : String(error),
  };
}

function renderFault(
  space: GardenSpace,
  entry: JudgedCandidate,
  at: Date,
  units: UnitPreferences,
  order: DateOrder,
): CropFault | null {
  if (entry.status !== 'approved') return null;
  try {
    synthesise(entry.candidate, at, units, order);
    return null;
  } catch (error) {
    return faultOf(space, entry.candidate, error);
  }
}

function refuseUnrenderable(
  judged: readonly JudgedCandidate[],
  space: GardenSpace,
  at: Date,
  units: UnitPreferences,
  order: DateOrder,
): RefusedRenders {
  const rewritten: JudgedCandidate[] = [];
  const skipped: CropFault[] = [];
  for (const entry of judged) {
    const fault = renderFault(space, entry, at, units, order);
    if (fault === null) rewritten.push(entry);
    else {
      rewritten.push({ ...entry, status: 'rejected', reason: fault.error });
      skipped.push(fault);
    }
  }
  return { judged: rewritten, skipped };
}

const NO_SUCH_SPACE = null;

const APPROVED_WITHOUT_REVIEW = 'approved by the validator; no model reviews tasks';

function linesFor(cancellation: Cancellation): StatusDiaryLines {
  const { task, said, statusReason } = cancellation;
  return statusReason === 'superseded_by_new_task'
    ? supersededLines(task.headline)
    : cancelledLines(task.headline, said);
}

async function cancelOne(
  client: EngineClient,
  cancellation: Cancellation,
  at: Date,
): Promise<void> {
  const { task, detail, statusReason } = cancellation;
  await setTaskStatus(client, {
    taskId: task.id,
    status: 'cancelled',
    reason: statusReason,
    detail,
    effectiveAt: at,
    diary: linesFor(cancellation),
  });
}

async function cancelAll(
  client: EngineClient,
  cancellations: readonly Cancellation[],
  at: Date,
): Promise<void> {
  for (const cancellation of cancellations) await cancelOne(client, cancellation, at);
}

function approvedWithRows(
  judged: readonly JudgedCandidate[],
  stored: ReadonlyMap<string, DecidedCandidate>,
  at: Date,
): readonly ApprovedCandidate[] {
  const approved: ApprovedCandidate[] = [];
  for (const entry of judged.filter((candidate) => candidate.status === 'approved')) {
    const row = stored.get(candidateKey(entry.candidate, at));
    if (row?.status !== 'approved') continue;
    approved.push({ candidate: entry.candidate, candidateRowId: row.rowId });
  }
  return approved;
}

function judgedAlready(
  generated: readonly TaskCandidate[],
  decided: ReadonlyMap<string, DecidedCandidate>,
  at: Date,
): readonly JudgedCandidate[] {
  const judged: JudgedCandidate[] = [];
  for (const candidate of generated) {
    const row = decided.get(candidateKey(candidate, at));
    if (row === undefined) continue;
    judged.push({
      candidate: {
        ...candidate,
        template_id: row.templateId,
        slot_values: row.slotValues,
        urgency: row.urgency,
        weather_dependent: row.weatherDependent,
        window_start: row.windowStart,
        window_end: row.windowEnd,
      },
      status: row.status,
      reason: row.reason,
    });
  }
  return judged;
}

async function decideCandidates(
  client: EngineClient,
  context: GenerationContext,
  judgement: DayJudgment,
  at: Date,
  dateOrder: DateOrder,
): Promise<RefusedRenders> {
  const { candidates, judged: validatorJudged, validated } = judgement;
  const decided = await readDecidedCandidates(
    client,
    candidates.map((candidate) => candidateKey(candidate, at)),
  );
  const isUndecided = (candidate: TaskCandidate): boolean =>
    !decided.has(candidateKey(candidate, at));

  const approved = validated.filter(isUndecided).map(approvedByValidator);
  const refused = refuseUnrenderable(approved, context.space, at, context.units, dateOrder);
  const rejected = validatorJudged.filter(
    (entry) => entry.status === 'rejected' && isUndecided(entry.candidate),
  );
  const guarded = refuseUnrenderable(
    [...rejected, ...refused.judged, ...judgedAlready(candidates, decided, at)],
    context.space,
    at,
    context.units,
    dateOrder,
  );
  return { judged: guarded.judged, skipped: [...refused.skipped, ...guarded.skipped] };
}

function approvedByValidator(candidate: TaskCandidate): JudgedCandidate {
  return { candidate, status: 'approved', reason: APPROVED_WITHOUT_REVIEW };
}

export async function runSpacePass(
  client: EngineClient,
  push: PushSender,
  settings: TrellisEnv,
  spaceId: string,
  at: Date,
): Promise<PassResult | null> {
  const assembled = await assemblePass(client, settings, spaceId, at);
  if (assembled === null) return NO_SUCH_SPACE;
  const { context, state } = assembled;
  const dateOrder = dateOrderOf(state.profile.locale);

  const answers = await readPhoneAnswers(client, [spaceId], context.openTasks);
  const judgement = judgeTheDay(context, answers, state.skipped);
  const { proposed } = judgement;

  const { judged, skipped } = await decideCandidates(client, context, judgement, at, dateOrder);

  const stored = await recordCandidates(client, judged, at);
  const released = await promoteTasks(
    client,
    approvedWithRows(judged, stored, at),
    at,
    context.units,
    dateOrder,
  );

  const cancellations = cancellationsToFile(context.space, proposed, released);
  await cancelAll(client, cancellations, at);

  const stillOpen = [...context.openTasks.filter(isStillOpen(cancellations)), ...released];
  const settled = settledOnThePhone(
    context.space,
    stillOpen,
    released.length === 0 ? answers : await readPhoneAnswers(client, [spaceId], stillOpen),
  );
  const interrupt = await raiseFrostInterrupt(client, push, {
    tasks: stillOpen.filter((task) => !settled.has(task.id)),
    forecast: context.forecast,
    at,
    units: context.units,
    dateOrder,
    profileId: state.profile.id,
    timeZone: state.space.location.timezone,
  });

  return {
    gardenSpaceId: spaceId,
    cancelled: cancellations,
    judged,
    released,
    interrupt,
    skipped: [...state.skipped, ...skipped],
  };
}

interface InterruptContext {
  readonly tasks: readonly Task[];
  readonly forecast: ForecastReading;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly dateOrder: DateOrder;
  readonly profileId: string;
  readonly timeZone: string;
}

async function raiseFrostInterrupt(
  client: EngineClient,
  push: PushSender,
  context: InterruptContext,
): Promise<DeliveryOutcome | null> {
  const message = composeFrostInterrupt(context);
  if (message === null) return null;
  const answers = await readNotificationAnswers(client, context.profileId);
  return deliver(
    client,
    push,
    message,
    { profileId: context.profileId, timeZone: context.timeZone, answers },
    context.at,
  );
}
