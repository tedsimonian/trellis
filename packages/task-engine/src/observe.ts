import {
  addDays,
  type CalendarDay,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type Planting,
  type StageKey,
  type TaskCandidate,
} from '@trellis/domain';
import type { CropRecord, CropStage } from '@trellis/crop-schema/pure';

import {
  passDay,
  RECENT_RELEASE_DAYS,
  type GenerationContext,
  type ResolvedPlanting,
} from './context.js';
import { oneTimeJobIsDone } from './one-time-jobs.js';
import { harvestYearHasCome } from './harvest-year.js';
import { sowAgainOffered } from './sowing/resow.js';
import {
  LOOKS_BEFORE_EXIT,
  notYetsPastTheLongestStay,
  notYetsPastTheLongestStayAfter,
  standingOn,
} from './stage.js';
import { TEMPLATES_BY_ID, type TemplateId } from './templates.js';

const OBSERVATION_TEMPLATE_BY_STAGE: Readonly<Partial<Record<StageKey, TemplateId>>> = {
  germinated: 'observe.confirm.germinated',
  seedling: 'observe.confirm.seedling',
  vegetative: 'observe.confirm.vegetative',
  flowering: 'observe.confirm.flowering',
  fruiting: 'observe.confirm.fruiting',
  harvest: 'observe.confirm.harvest',
};

export const ASSUMPTION_TEMPLATE_BY_STAGE: Readonly<Partial<Record<StageKey, TemplateId>>> = {
  germinated: 'observe.assumed.germinated',
  seedling: 'observe.assumed.seedling',
  vegetative: 'observe.assumed.vegetative',
  flowering: 'observe.assumed.flowering',
  fruiting: 'observe.assumed.fruiting',
  harvest: 'observe.assumed.harvest',
};

const EXIT_TEMPLATE_BY_STAGE: Readonly<Partial<Record<StageKey, TemplateId>>> = {
  germinated: 'observe.exit.germinated',
  seedling: 'observe.exit.seedling',
  vegetative: 'observe.exit.vegetative',
  flowering: 'observe.exit.flowering',
  fruiting: 'observe.exit.fruiting',
  harvest: 'observe.exit.harvest',
};

const SOWING_CLOSED_EXIT = 'observe.exit.germinated.sowing_closed' satisfies TemplateId;

export const HARVEST_OBSERVATION_TEMPLATE = 'observe.confirm.harvest' satisfies TemplateId;

export function stageObservedBy(templateId: string): StageKey | null {
  for (const [stageKey, id] of Object.entries(OBSERVATION_TEMPLATE_BY_STAGE)) {
    if (id === templateId) return stageKey as StageKey;
  }
  return null;
}

export function stageExitedBy(templateId: string): StageKey | null {
  if (templateId === SOWING_CLOSED_EXIT) return 'germinated';
  for (const [stageKey, id] of Object.entries(EXIT_TEMPLATE_BY_STAGE)) {
    if (id === templateId) return stageKey as StageKey;
  }
  return null;
}

export function isStageExit(templateId: string): boolean {
  return stageExitedBy(templateId) !== null;
}

export function stageLookedAtBy(templateId: string): StageKey | null {
  return stageObservedBy(templateId) ?? stageExitedBy(templateId);
}

export const STAGE_LOOK_TEMPLATE_IDS: readonly TemplateId[] = [
  ...Object.values(OBSERVATION_TEMPLATE_BY_STAGE),
  ...Object.values(EXIT_TEMPLATE_BY_STAGE),
  SOWING_CLOSED_EXIT,
];

export function isStageObservation(templateId: string): boolean {
  return stageObservedBy(templateId) !== null;
}

export function stageAssumedBy(templateId: string): StageKey | null {
  for (const [stageKey, id] of Object.entries(ASSUMPTION_TEMPLATE_BY_STAGE)) {
    if (id === templateId) return stageKey as StageKey;
  }
  return null;
}

export function isStageAssumption(templateId: string): boolean {
  return stageAssumedBy(templateId) !== null;
}

export function isAStageQuestion(templateId: string): boolean {
  return isStageObservation(templateId) || isStageExit(templateId) || isStageAssumption(templateId);
}

export interface ObservationRequest {
  readonly planting: ResolvedPlanting['planting'];
  readonly crop: CropRecord;
  readonly stageKey: StageKey;
  readonly standingOnStage: StageKey;
  readonly prompt: string;
  readonly templateId: TemplateId;
  readonly windowDays: number;
  readonly waitingDays: number;
}

export interface ObservationHold {
  readonly planting: ResolvedPlanting['planting'];
  readonly reason: string;
}

export interface ObservationPass {
  readonly due: readonly ObservationRequest[];
  readonly held: readonly ObservationHold[];
}

function stageOnTheSpine(crop: CropRecord, stageKey: StageKey): CropStage | undefined {
  return crop.stages.find((stage) => stage.stage_key === stageKey);
}

function daysBeforeAsking(stage: CropStage | undefined): number | null {
  return stage?.typical_duration_days?.min ?? null;
}

function questionStandsFor(stage: CropStage | undefined): number {
  const band = stage?.typical_duration_days;
  return band === undefined ? 0 : band.max - band.min;
}

function tooSoonReason(crop: CropRecord, stageKey: StageKey, daysToGo: number): string {
  return (
    `the ${crop.common_name.toLowerCase()} typically takes ${String(daysToGo)} more days to ` +
    `reach ${stageKey}, so there is nothing to see yet`
  );
}

const ALREADY_ASKED = 'a question about this plant is already open';

const ASKED_ENOUGH = 'the gardener has said not yet twice and has been offered a way out';

const THIN_FIRST = 'the seedlings are to be thinned before anyone asks how they have grown';

const ONE_A_MORNING = 'one question about a plant is enough for one morning';

function noTemplateReason(stageKey: StageKey): string {
  return `nothing asks a gardener to confirm ${stageKey} by eye`;
}

const NO_BAND =
  'the record says nothing about how long this stage lasts, so nothing knows when to ask';

interface Waiting {
  readonly stageKey: StageKey;
  readonly prompt: string;
  readonly standingOnStage: StageKey;
  readonly enteredOn: CalendarDay;
}

function waitingOnALook(resolved: ResolvedPlanting, on: CalendarDay): Waiting | null {
  const standing = standingOn(resolved.crop, resolved.planting, on);
  const wait = standing.waitingOn;
  if (wait.kind !== 'observation') return null;
  if (wait.stageKey === 'harvest' && !harvestYearHasCome(resolved.crop, resolved.planting, on)) {
    return null;
  }
  return {
    stageKey: wait.stageKey,
    prompt: wait.prompt,
    standingOnStage: standing.stageKey,
    enteredOn: standing.enteredOn,
  };
}

function alreadyAsked(context: GenerationContext, plantingId: string): boolean {
  return context.openTasks.some(
    (task) => task.planting_id === plantingId && stageLookedAtBy(task.template_id) !== null,
  );
}

function isThinFor(
  plantingId: string,
  task: Pick<TaskCandidate, 'planting_id' | 'template_id'>,
): boolean {
  return (
    task.planting_id === plantingId && TEMPLATES_BY_ID.get(task.template_id)?.family === 'thin'
  );
}

function thinIsPending(
  context: GenerationContext,
  dueThisPass: readonly TaskCandidate[],
  planting: Planting,
): boolean {
  if (oneTimeJobIsDone(planting, 'thin')) return false;
  const released = [...context.openTasks, ...context.recentlyReleased].filter((task) =>
    isThinFor(planting.id, task),
  );
  if (released.some((task) => context.answered.has(task.id))) return false;
  return released.length > 0 || dueThisPass.some((candidate) => isThinFor(planting.id, candidate));
}

function sowingIsOpen(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  return sowAgainOffered({
    crop: resolved.crop,
    planting: resolved.planting,
    climate: context.climate,
    place: context.space,
    containers: context.space.containers,
    on: context.today,
  });
}

function exitTemplateFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  stageKey: StageKey,
): TemplateId | undefined {
  if (stageKey === 'germinated' && !sowingIsOpen(context, resolved)) return SOWING_CLOSED_EXIT;
  return EXIT_TEMPLATE_BY_STAGE[stageKey];
}

function wayOutIsSpent(context: GenerationContext, planting: Planting): boolean {
  const said = planting.look_said_not_yet;
  if (said === undefined) return false;
  const lastChance = formatIsoDate(addDays(parseIsoDate(said.on), RECENT_RELEASE_DAYS));
  return (
    context.today >= lastChance ||
    context.recentlyReleased.some(
      (task) => task.planting_id === planting.id && isStageExit(task.template_id),
    )
  );
}

function lookOrExitFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  stageKey: StageKey,
  notYets: number,
): TemplateId | ObservationHold | undefined {
  if (notYets < LOOKS_BEFORE_EXIT) return OBSERVATION_TEMPLATE_BY_STAGE[stageKey];
  if (notYets > LOOKS_BEFORE_EXIT || wayOutIsSpent(context, resolved.planting)) {
    return { planting: resolved.planting, reason: ASKED_ENOUGH };
  }
  return exitTemplateFor(context, resolved, stageKey);
}

function templateToAsk(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  waiting: Waiting,
): TemplateId | ObservationHold {
  const { crop, planting } = resolved;
  const notYets = notYetsPastTheLongestStay(crop, planting, waiting.stageKey, {
    stageKey: waiting.standingOnStage,
    enteredOn: waiting.enteredOn,
  });
  const templateId = lookOrExitFor(context, resolved, waiting.stageKey, notYets);
  return templateId ?? { planting, reason: noTemplateReason(waiting.stageKey) };
}

function holdBeforeAsking(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  stageKey: StageKey,
  daysToGo: number,
): ObservationHold | null {
  const { planting, crop } = resolved;
  if (daysToGo > 0) return { planting, reason: tooSoonReason(crop, stageKey, daysToGo) };
  if (alreadyAsked(context, planting.id)) return { planting, reason: ALREADY_ASKED };
  return null;
}

function requestFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  waiting: Waiting,
): ObservationRequest | ObservationHold {
  const { planting, crop } = resolved;
  const templateId = templateToAsk(context, resolved, waiting);
  if (typeof templateId !== 'string') return templateId;
  const standing = stageOnTheSpine(crop, waiting.standingOnStage);
  const before = daysBeforeAsking(standing);
  if (before === null) return { planting, reason: NO_BAND };

  const waitingDays = differenceInDays(parseIsoDate(waiting.enteredOn), passDay(context));
  const hold = holdBeforeAsking(context, resolved, waiting.stageKey, before - waitingDays);
  if (hold !== null) return hold;

  return {
    planting,
    crop,
    stageKey: waiting.stageKey,
    standingOnStage: waiting.standingOnStage,
    prompt: waiting.prompt,
    templateId,
    windowDays: questionStandsFor(standing),
    waitingDays,
  };
}

function isRequest(outcome: ObservationRequest | ObservationHold): outcome is ObservationRequest {
  return 'prompt' in outcome;
}

function stageHasRunLong(request: ObservationRequest): boolean {
  const before = daysBeforeAsking(stageOnTheSpine(request.crop, request.standingOnStage)) ?? 0;
  return request.waitingDays - before >= request.windowDays;
}

function holdForThin(
  context: GenerationContext,
  dueThisPass: readonly TaskCandidate[],
  outcome: ObservationRequest | ObservationHold,
): ObservationRequest | ObservationHold {
  if (!isRequest(outcome) || stageHasRunLong(outcome)) return outcome;
  if (!thinIsPending(context, dueThisPass, outcome.planting)) return outcome;
  return { planting: outcome.planting, reason: THIN_FIRST };
}

function longestWaitFirst(left: ObservationRequest, right: ObservationRequest): number {
  const byWait = right.waitingDays - left.waitingDays;
  return byWait === 0 ? left.planting.id.localeCompare(right.planting.id) : byWait;
}

export function observationsDue(
  context: GenerationContext,
  resolvedPlantings: readonly ResolvedPlanting[],
  dueThisPass: readonly TaskCandidate[],
): ObservationPass {
  const on = context.today;
  const due: ObservationRequest[] = [];
  const held: ObservationHold[] = [];
  for (const resolved of resolvedPlantings) {
    const waiting = waitingOnALook(resolved, on);
    if (waiting === null) continue;
    const outcome = holdForThin(context, dueThisPass, requestFor(context, resolved, waiting));
    if (isRequest(outcome)) due.push(outcome);
    else held.push(outcome);
  }
  due.sort(longestWaitFirst);
  return {
    due,
    held: [
      ...held,
      ...due.slice(1).map((request) => ({ planting: request.planting, reason: ONE_A_MORNING })),
    ],
  };
}

function isWaitingToSee(
  crop: CropRecord,
  planting: Planting,
  stageKey: StageKey,
  on: CalendarDay,
): boolean {
  if (planting.status !== 'active') return false;
  const wait = standingOn(crop, planting, on).waitingOn;
  return wait.kind === 'observation' && wait.stageKey === stageKey;
}

function wasSaidNotYetSince(planting: Planting, stageKey: StageKey, on: CalendarDay): boolean {
  const said = planting.look_said_not_yet;
  return said?.stage_key === stageKey && said.on >= on;
}

export function plantingAfterObservation(
  crop: CropRecord,
  planting: Planting,
  stageKey: StageKey,
  on: CalendarDay,
): Planting {
  if (!isWaitingToSee(crop, planting, stageKey, on)) return planting;
  return { ...planting, current_stage_key: stageKey, stage_entered_on: on };
}

export function plantingAfterLookSaidNotYet(
  crop: CropRecord,
  planting: Planting,
  stageKey: StageKey,
  on: CalendarDay,
): Planting {
  if (!isWaitingToSee(crop, planting, stageKey, on)) return planting;
  if (wasSaidNotYetSince(planting, stageKey, on)) return planting;
  const pastLongest = notYetsPastTheLongestStayAfter(crop, planting, stageKey, on);
  return {
    ...planting,
    look_said_not_yet: { stage_key: stageKey, on, past_longest_stay: pastLongest },
  };
}
