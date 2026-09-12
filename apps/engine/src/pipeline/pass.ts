import type { AgentLayer, AgentRunRecord } from '@trellis/agent';
import {
  differenceInDays,
  type ForecastReading,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import {
  confirmationOpportunityDays,
  generateCandidates,
  validateCandidates,
} from '@trellis/task-engine';

import { assumedNotDoneLines, cancelledLines, supersededLines, type DiaryLines } from '../copy.js';
import { deliver, type DeliveryOutcome } from '../notify/deliver.js';
import { composeFrostInterrupt } from '../notify/interrupt.js';
import type { PushSender } from '../notify/push.js';
import { readNotificationAnswers } from '../read/reach.js';
import { readDiaryWindow, readRecentTasks } from '../read/recent.js';
import { readUnansweredTasks } from '../read/tasks.js';
import type { EngineClient } from '../supabase.js';
import { calendarDayIn } from '../timezone.js';
import { promoteTasks, recordCandidates, type ApprovedCandidate } from '../write/promote.js';
import { writeAgentRun } from '../write/runs.js';
import { setTaskStatus } from '../write/status.js';
import { assemblePass } from './assemble.js';
import { writeClauses } from './clause.js';
import { reviewCandidates } from './review.js';
import {
  cancellationsToFile,
  revalidate,
  supersededTasks,
  type Cancellation,
} from './revalidate.js';
import { forecastSummary, gardenSummary } from './summary.js';

/**
 * One pass over one garden space, which is the whole pipeline of section 5.1.
 *
 * Assemble, revalidate, generate, validate, review, synthesise, promote. The
 * same function runs behind the daily cron and behind the forecast-changed
 * event, because section 5.7's Thursday is section 5.7's Monday with a
 * different forecast in it: there is no separate revalidation-only path, and a
 * second one would be a second answer to what a gardener is asked to do.
 *
 * The clock is a parameter here and everywhere below. Nothing under this
 * function reads the wall clock, which is what makes a pass replayable and what
 * plan section 16.2 asks for in as many words.
 */

/** What one pass did, in the terms an operator and a test both read. */
export interface PassResult {
  readonly gardenSpaceId: string;
  /**
   * Open tasks the pass retired, each carrying which of the two it was.
   *
   * A task whose weather stopped holding, and a frost card a fresher warning
   * replaced. See `Cancellation.statusReason`.
   */
  readonly cancelled: readonly Cancellation[];
  /** Every candidate the pass judged, whichever way it went. */
  readonly judged: readonly JudgedCandidate[];
  /** The tasks that reached `tasks`, which is the only thing a gardener will see. */
  readonly released: readonly Task[];
  /** Why the pass ran without a review, or null where it did not. */
  readonly degradedReason: string | null;
  /**
   * What became of the frost interrupt, or null where none was owed.
   *
   * Every value except `sent` is a reason nothing left the building, and all of
   * them are ordinary: no open frost job, no handset yet, or the space already
   * warned about this frost.
   */
  readonly interrupt: DeliveryOutcome | null;
}

/** What a pass over a space that is not there returns. */
const NO_SUCH_SPACE = null;

/**
 * What the book says about one retirement, which is not one sentence.
 *
 * A job that stopped being needed and a job that is being restated are two
 * different events, and the diary is the one place a gardener meets either. The
 * words are chosen from the typed reason rather than from the prose beside it,
 * because the prose is the generator's and this is a claim about what happened
 * to the card.
 *
 * **What the entry quotes is `said` and never `detail`.** The generator's own
 * sentence is for the event log: it names models, cells and dates, and the book
 * a gardener reads is the last place any of that belongs. `revalidate` is where
 * the two are settled.
 *
 * The task's own stored headline is quoted rather than retold, and so is the
 * expiry sweep's below. Those two are the only frozen sentences the engine
 * still reads, deliberately: `../copy.ts` says why a record of what was said
 * quotes what was said, where everything the engine tells a gardener now is
 * written again from the task's own figures.
 */
function linesFor(cancellation: Cancellation): DiaryLines {
  const { task, said, statusReason } = cancellation;
  return statusReason === 'superseded_by_new_task'
    ? supersededLines(task.headline)
    : cancelledLines(task.headline, said);
}

/** Cancels one open task whose precondition stopped holding, and says so in the diary. */
async function cancelOne(
  client: EngineClient,
  cancellation: Cancellation,
  at: Date,
): Promise<void> {
  const { task, detail, statusReason } = cancellation;
  await setTaskStatus(client, {
    taskId: task.id,
    status: 'cancelled',
    // The fact, not the sentence. Which precondition failed is the generator's
    // to say and it says it in prose, so the typed reason is the one thing the
    // engine can state without inventing a classification: it stopped holding,
    // or a later task covers the same work.
    reason: statusReason,
    detail,
    effectiveAt: at,
    // No template covers a cancellation, so the caller supplies both lines and
    // the function refuses the call without them. Section 5.7: a cancelled task
    // does not silently vanish.
    diary: linesFor(cancellation),
  });
}

/** Cancels every open task whose precondition stopped holding. */
async function cancelAll(
  client: EngineClient,
  cancellations: readonly Cancellation[],
  at: Date,
): Promise<void> {
  for (const cancellation of cancellations) await cancelOne(client, cancellation, at);
}

/** Appends one row per completed model call, which is the whole cost model. */
async function recordRuns(
  client: EngineClient,
  runs: readonly (AgentRunRecord | null)[],
  profileId: string,
  spaceId: string,
): Promise<void> {
  for (const run of runs) {
    if (run !== null) await writeAgentRun(client, run, profileId, spaceId);
  }
}

/** The approved candidates, paired with the identity their recorded rows were given. */
function approvedWithRows(
  judged: readonly JudgedCandidate[],
  rowIds: readonly string[],
): readonly ApprovedCandidate[] {
  const approved: ApprovedCandidate[] = [];
  for (const [index, entry] of judged.entries()) {
    const candidateRowId = rowIds[index];
    if (entry.status !== 'approved' || candidateRowId === undefined) continue;
    approved.push({ candidate: entry.candidate, candidateRowId });
  }
  return approved;
}

/** The judged list with each approved candidate replaced by its clause-carrying self. */
function withClauses(
  judged: readonly JudgedCandidate[],
  clauseById: ReadonlyMap<string, TaskCandidate>,
): readonly JudgedCandidate[] {
  return judged.map((entry) => {
    const written = clauseById.get(entry.candidate.id);
    return written === undefined ? entry : { ...entry, candidate: written };
  });
}

/**
 * Runs the whole pipeline for one garden space.
 *
 * @param client - The database client.
 * @param agent - The model layer, which the pass names purposes on and never models.
 * @param push - The push service, for the one notification a pass can raise.
 * @param spaceId - The space to run for.
 * @param at - The instant the pass runs at, read once at the edge and injected here.
 * @returns What the pass did, or null when the id names no live space.
 */
export async function runSpacePass(
  client: EngineClient,
  agent: AgentLayer,
  push: PushSender,
  spaceId: string,
  at: Date,
): Promise<PassResult | null> {
  const assembled = await assemblePass(client, spaceId, at);
  if (assembled === null) return NO_SUCH_SPACE;
  const { context, state, forecast } = assembled;

  const { candidates, held } = generateCandidates(context);

  // Proposed here and filed after the promotion below, because a supersession
  // is one half of a correction: retiring the stale card before the fresh one
  // is out can leave the gardener holding nothing at all about the night they
  // were warned about. See `cancellationsToFile`.
  const proposed = revalidate(
    context.space,
    context.openTasks,
    candidates,
    held,
    context.forecast,
    at,
    context.today,
  );

  // Validated against what the gardener would be holding once this pass has
  // done what it proposes. A frost card the fresh candidate replaces is out of
  // the open set here, or `rejectForDuplicate` would refuse the replacement
  // against the very card it replaces, and it is named to the validator so the
  // volume cap cannot withhold that replacement either.
  const stillOpenTasks = context.openTasks.filter(isStillOpen(proposed));
  const { judged: validatorJudged, validated } = validateCandidates(
    { ...context, openTasks: stillOpenTasks },
    candidates,
    supersededTasks(proposed),
  );

  const review = await reviewCandidates(agent.reviewer, validated, {
    garden_space_id: spaceId,
    // The garden's own calendar day, off the one timezone the two reads below
    // already use. Deriving it here rather than in the prompt is what keeps a
    // second clock out of `packages/agent`, which names no zone at all.
    today: calendarDayIn(state.space.location.timezone, at),
    garden_summary: gardenSummary(state.space),
    forecast_summary: forecastSummary(forecast, context.units),
    diary: await readDiaryWindow(client, spaceId, at, state.space.location.timezone),
    recent_tasks: await readRecentTasks(client, spaceId, at, state.space.location.timezone),
  });
  await recordRuns(client, [review.run], state.profile.id, spaceId);

  const approvedCandidates = review.judged
    .filter((entry) => entry.status === 'approved')
    .map((entry) => entry.candidate);
  const clauses = await writeClauses(agent.clauseWriter, approvedCandidates, {
    forecast: context.forecast,
    // The garden's own calendar day, which is the "now" every offered sentence
    // is worded from. A sowing card is released before its calendar band opens,
    // so the days between this one and the day its window starts are days the
    // sentence speaks for and nothing else would have read.
    today: context.today,
    exposure: context.space.exposure,
    units: context.units,
  });
  await recordRuns(client, clauses.runs, state.profile.id, spaceId);

  const clauseById = new Map(clauses.candidates.map((candidate) => [candidate.id, candidate]));
  const rejected = validatorJudged.filter((entry) => entry.status === 'rejected');
  const judged = [...rejected, ...withClauses(review.judged, clauseById)];

  const rowIds = await recordCandidates(client, judged);
  const released = await promoteTasks(client, approvedWithRows(judged, rowIds), at, context.units);

  // Now that the replacements are out, and only the ones they answer for.
  const cancellations = cancellationsToFile(context.space, proposed, released);
  await cancelAll(client, cancellations, at);

  // The one place a notification is raised from, and it is here rather than in
  // a sweep of its own because the interrupt is not scheduled: it fires on a
  // change in the weather with an open task about it, and this is the function
  // that has just decided both. The tasks it reads are the ones still open
  // after everything above, which is read off what was filed rather than off
  // what was proposed: a supersession whose replacement never landed left the
  // stale card standing, and the gardener is still holding it.
  const stillOpen = [...context.openTasks.filter(isStillOpen(cancellations)), ...released];
  const interrupt = await raiseFrostInterrupt(client, push, {
    tasks: stillOpen,
    forecast: context.forecast,
    at,
    units: context.units,
    profileId: state.profile.id,
    timeZone: state.space.location.timezone,
  });

  return {
    gardenSpaceId: spaceId,
    cancelled: cancellations,
    judged,
    released,
    degradedReason: review.degradedReason,
    interrupt,
  };
}

/** What the interrupt needs beyond what it composes from. */
interface InterruptContext {
  readonly tasks: readonly Task[];
  readonly forecast: ForecastReading;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly profileId: string;
  /**
   * The garden's own timezone, not the gardener's.
   *
   * Which night the frost falls on is a fact about the bed rather than about its
   * owner, and the composer reads it off the forecast's own timezone, which is
   * this one. It is carried here as well because `deliver` names a recipient,
   * and it changes nothing there: quiet hours do not hold this channel and it
   * spends no daily budget, so neither of the two things a recipient's timezone
   * decides applies to it.
   */
  readonly timeZone: string;
}

/** Whether a task survived this pass's own cancellations. */
function isStillOpen(cancelled: readonly Cancellation[]): (task: Task) => boolean {
  const gone = new Set(cancelled.map((cancellation) => cancellation.task.id));
  return (task) => !gone.has(task.id);
}

/**
 * Raises the frost interrupt for this space, where one is owed.
 *
 * Composed and delivered rather than queued, because there is nothing to queue
 * it into: the whole point of this channel is that it is not scheduled.
 *
 * The gardener's own answer is read here rather than carried on the context,
 * and it is read after the message is composed rather than before: a pass that
 * owes no frost warning is every pass on every day there is no frost, so asking
 * first would put one read on every space on every morning to answer a question
 * almost none of them ask. The digest path never calls this, because
 * `readDigestSubscribers` already has the rows.
 */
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

/** What the expiry sweep did to one space. */
export interface SweepResult {
  readonly gardenSpaceId: string;
  readonly expired: readonly Task[];
}

/**
 * Whether the engine has waited long enough to give up on a job.
 *
 * A window closing is not the moment to assume, because the gardener is about to
 * be asked. `observe.confirm` raises a question after the family's own grace
 * period and it stands for its own span, and expiring inside that would expire a
 * job the product is still asking about, which is the product answering its own
 * question. `confirmationOpportunityDays` is that whole span, derived by the
 * task engine from the two figures the confirmation rule itself uses.
 *
 * @param task - The job whose window closed.
 * @param at - The instant the sweep runs at.
 * @returns True when the question has run out as well as the window.
 */
function questionRanOut(task: Task, at: Date): boolean {
  return differenceInDays(task.window_end, at) > confirmationOpportunityDays(task);
}

/**
 * The expiry sweep: windows that closed, with nobody having answered and the
 * question about it having run out too.
 *
 * Section 5.10 step 3. The window state itself is derived and nothing is written
 * when a deadline passes, so this is not a sweep that keeps a view up to date.
 * It is the moment the engine states an assumption: nobody said, so we are
 * assuming it did not happen, and the diary marks that as an assumption and
 * invites a correction. The actor is what makes the two tellable apart later,
 * because an expiry the gardener asked for is a fact and this one is a guess.
 *
 * The wait is what keeps section 5.10's own metric honest. Expiring every closed
 * window the same morning would count the product's silence rather than the
 * gardener's.
 *
 * **It asks `theCardsDayWasAnswered` nowhere and must not.** That question holds
 * a card the pass has nothing to say about, and this sweep reads no weather at
 * all: what it acts on is a window that closed and a question that went
 * unanswered, both facts about days already behind the garden. A forecast the
 * models went quiet about says nothing either way about whether somebody did the
 * work, and a card whose window has shut is past being put back.
 *
 * @param client - The database client.
 * @param spaceId - The space to sweep.
 * @param at - The instant the sweep runs at.
 * @returns The tasks it expired.
 */
export async function runExpirySweep(
  client: EngineClient,
  spaceId: string,
  at: Date,
): Promise<SweepResult> {
  const givenUp = (await readUnansweredTasks(client, spaceId, at)).filter((task) =>
    questionRanOut(task, at),
  );
  for (const task of givenUp) {
    await setTaskStatus(client, {
      taskId: task.id,
      status: 'expired',
      reason: 'window_elapsed_no_response',
      detail: assumedNotDoneLines(task.headline).note,
      // When it stopped being possible, which is when the window closed, not
      // when the sweep happened to run.
      effectiveAt: task.window_end,
      diary: assumedNotDoneLines(task.headline),
    });
  }
  return { gardenSpaceId: spaceId, expired: givenUp };
}
