import type { ForecastDay, Task, UnitPreferences } from '@trellis/domain';

import { noticeFor, type Notice, type Reachability } from '../notice';
import { answersOn, type AnswerLog, type Answers } from '../record/answers';
import { instantOn } from './calendar';
import { statusRole, type StatusRole } from './card';
import { THIS_MONTH, afterLine, dayCountLine } from './copy';
import { buildDay, type DayStack, type NextThing } from './day';
import { dayOf, lastDate, lastForecastDateBy, weatherOf, type Season } from './season';

/**
 * The Tasks screen, as a value.
 *
 * Four states cover every day of a season and they differ only in what fills the
 * stage: the header, the progress row and the footer keep their positions in all
 * of them, so the screen never reflows between days. Three more say that what is
 * on the stage is not as fresh as it should be.
 *
 * Everything here is a pure function of a season, a clock and what the gardener
 * has already answered. That is what makes the states testable without a device,
 * and it is why the screen itself has no conditions of its own beyond drawing
 * whichever one it was handed.
 */

/**
 * One segment of the day progress row.
 *
 * Three states, which is what `.pips i`, `.pips i.done` and the job on the stage
 * draw on `screens-season-today.html`: a job still to come, a job already
 * answered, and the one job the stage is showing. The current one is the only
 * segment that carries a hue, and the hue is the job's own status rather than a
 * mark of its own, so the row and the card's rule cannot disagree about it.
 */
export type ProgressSegment =
  | { readonly kind: 'answered' }
  | { readonly kind: 'current'; readonly status: StatusRole }
  | { readonly kind: 'waiting' };

/** What fills the stage. */
export type Stage =
  | { readonly kind: 'working'; readonly task: Task; readonly interrupt: boolean }
  | { readonly kind: 'finished'; readonly done: number; readonly heldBack: number }
  | { readonly kind: 'rest' };

/** The whole screen. */
export interface DayScreen {
  /** The day being shown, which is today whenever the season knows about today. */
  readonly date: string;
  /**
   * The instant every window state on this screen is derived at.
   *
   * Carried rather than recomputed, because the card and its window bar both
   * need it and two halves of one screen must never disagree about the time.
   *
   * It is the shown day's instant and not the gardener's own, which are the same
   * instant on every day the season reaches and two different ones once it does
   * not; `answeringAt` below is the other half of that.
   */
  readonly at: Date;
  /**
   * The instant an answer given now is judged against.
   *
   * **The day being drawn and the day being lived are two different facts, and
   * only one of them may decide what an answer records.** `date` above is what
   * the app can show, which falls back to the last day the plan reaches; this is
   * where the gardener is actually standing. Deriving both from the shown day is
   * what let a job whose window closed in October 2027 still look open on 20
   * April 2028, so the gardener was never asked which day they did the work and
   * pressing Done wrote a diary entry for an act that did not happen.
   *
   * Everything drawn keeps reading `at`, because a window bar and a status hue
   * are statements about the day on the screen. This decides one thing only:
   * whether answering has to ask when the work happened. See
   * `day/completion.ts`.
   *
   * So on a return morning the header, the weather line, the kicker, the window
   * bar and the season sheet all still speak for the stale day while the footer
   * speaks for now. The sheet is in that list because `day/use-day.ts` builds it
   * with `at: screen.at` and `date: screen.date`, so `whenLabel` in
   * `season/sheet.ts` reads `Today` for every job of the shown day, and the
   * gardener reaches it from the day's own control. What a return morning should
   * show is a product decision that is still open.
   *
   * The picker belongs to that same open decision. `earliestOffered` in
   * `day/completion.ts` takes the later of the job's own `window_start` and the
   * backstop, so on a long return every day it offers falls inside the stretch
   * the gardener was away and none of them is a day the work could have happened
   * on. What this settles is only that the app stops choosing the date silently,
   * not that the gardener can record what really happened.
   */
  readonly answeringAt: Date;
  /** The weather for that day, or null where the recording says nothing. */
  readonly weather: ForecastDay | null;
  readonly stage: Stage;
  readonly progress: readonly ProgressSegment[];
  /**
   * The legend under the progress row: where in the day the stage is.
   *
   * Derived here rather than in the screen because it is the same reading of
   * the same stack the stage itself comes from. A screen that counted the row
   * again could show a job and a position that disagreed about it.
   */
  readonly countLine: string;
  /**
   * The line under the card: how much of the day is behind it, or null in every
   * state that has no card.
   */
  readonly afterLine: string | null;
  /** Everything the day is not showing, as a count of distinct jobs. */
  readonly heldBack: number;
  /** How far that count reaches, which the counted line states beside it. */
  readonly heldBackHorizon: string;
  /** The next dated thing, which the finished and quiet days end on. */
  readonly next: NextThing | null;
  /**
   * Why nothing is needed, which the quiet day states under its sentence.
   *
   * Null in every other state, because a day with a job on it does not have to
   * justify itself, and null on a quiet day the app holds no statable reason
   * for. See `restReasonFor` in `day.ts`.
   */
  readonly restReason: string | null;
  readonly notice: Notice | null;
}

/** Everything the screen is derived from. */
export interface DayInput {
  readonly season: Season;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /** The instant the phone read off its clock, once, at the edge. */
  readonly clock: Date;
  readonly units: UnitPreferences;
  /**
   * Everything the gardener has answered, as one log rather than as a day's
   * worth of it.
   *
   * The whole log, because the screen reads it twice and the two readings are
   * different questions. Which jobs the day holds at all needs to know when each
   * answer was given, so that an answered job leaves the day after the one it
   * was answered on; which of the jobs it holds are already behind the gardener
   * needs only what stands today. Deriving one of those two outside and passing
   * the other in is what would let the stack and the progress row disagree about
   * the same job.
   */
  readonly log: AnswerLog;
  readonly reachability: Reachability;
  /** True when something the gardener asked for could not be saved. */
  readonly saveFailed: boolean;
  /** The headline of a job whose answer the record refused, or null. */
  readonly refusedJob: string | null;
}

/**
 * The day the app can actually show.
 *
 * Today, whenever the season reaches that far. Otherwise the last day it knows
 * about, which is the honest answer: the app is showing what it knew, and the
 * notice below says so.
 */
function shownDate(season: Season, today: string): string | null {
  return dayOf(season, today) === null ? lastDate(season) : today;
}

/**
 * One segment per job: answered, on the stage, or still to come.
 *
 * @param task - The job the segment stands for.
 * @param current - The job the stage is showing, or null once the day is done.
 * @param answers - What the gardener has answered so far.
 * @param at - The instant the day is being drawn at, which the status hue reads.
 * @returns The segment.
 */
function segmentFor(task: Task, current: Task | null, answers: Answers, at: Date): ProgressSegment {
  if (answers[task.id] !== undefined) return { kind: 'answered' };
  if (task === current) return { kind: 'current', status: statusRole(task, at) };
  return { kind: 'waiting' };
}

/** One segment per job, filled as each is answered. */
function progressOf(stack: DayStack, answers: Answers, at: Date): readonly ProgressSegment[] {
  const current = currentTask(stack, answers);
  return stack.tasks.map((task) => segmentFor(task, current, answers, at));
}

/** The first job the gardener has not answered yet. */
function currentTask(stack: DayStack, answers: Answers): Task | null {
  return stack.tasks.find((task) => answers[task.id] === undefined) ?? null;
}

/**
 * How many of the day's jobs are behind the one on the stage.
 *
 * The stack hands one job over at a time, so this is both the position of the
 * job on the stage and the count of the ones already answered. It is the whole
 * length once every one of them has been answered, which is the finished state.
 */
function positionIn(stack: DayStack, answers: Answers): number {
  const index = stack.tasks.findIndex((task) => answers[task.id] === undefined);
  return index === -1 ? stack.tasks.length : index;
}

/** How many jobs were marked done rather than deferred. */
function doneCount(stack: DayStack, answers: Answers): number {
  return stack.tasks.filter((task) => answers[task.id] === 'done').length;
}

/** What fills the stage: a job, a confirmation, or the statement that there is none. */
function stageOf(stack: DayStack, answers: Answers): Stage {
  if (stack.tasks.length === 0) return { kind: 'rest' };
  const task = currentTask(stack, answers);
  if (task === null) {
    return { kind: 'finished', done: doneCount(stack, answers), heldBack: stack.heldBack };
  }
  return { kind: 'working', task, interrupt: task.weather_dependent };
}

/** The empty stack a day the season has never heard of produces. */
function emptyStack(date: string): DayStack {
  // Nothing is held back, so the horizon is never drawn; it is still the
  // tightest true one rather than a placeholder.
  return {
    date,
    tasks: [],
    heldBack: 0,
    heldBackHorizon: THIS_MONTH,
    next: null,
    // A day the season has never heard of is not a quiet day, it is a day
    // outside the season, and the notice under the header is what says so.
    restReason: null,
  };
}

/**
 * Builds the whole screen.
 *
 * @param input - The season, the clock, the settings and what has been answered.
 * @returns The screen, ready to draw.
 */
export function dayScreen(input: DayInput): DayScreen {
  const shown = shownDate(input.season, input.today) ?? input.today;
  const answeringAt = instantOn(input.today, input.clock);
  // The same instant rather than a second reading of it, on every day the season
  // reaches. The two only part where the shown day is not today.
  const at = shown === input.today ? answeringAt : instantOn(shown, input.clock);
  // Scoped to today rather than to the day being shown, because a deferral is
  // scoped to the day the gardener gave it. The two are the same day in every
  // season that reaches today, and where a stale season shows its last known day
  // instead, a deferral given this morning is still a thing said this morning.
  const answers = answersOn(input.log, input.today);
  const stack = buildDay(input.season, shown, at, input.units, input.log) ?? emptyStack(shown);
  const stage = stageOf(stack, answers);
  const position = positionIn(stack, answers);
  return {
    date: shown,
    at,
    answeringAt,
    weather: weatherOf(input.season, shown),
    stage,
    progress: progressOf(stack, answers, at),
    countLine: dayCountLine(position, stack.tasks.length),
    afterLine: stage.kind === 'working' ? afterLine(stack.tasks.length - position - 1) : null,
    heldBack: stack.heldBack,
    heldBackHorizon: stack.heldBackHorizon,
    next: stack.next,
    restReason: stage.kind === 'rest' ? stack.restReason : null,
    notice: noticeFor({
      today: input.today,
      // How far the recording reaches, measured against the forecast rather
      // than the plan: the plan runs to the autumn frost and the forecast runs
      // about a week, so measuring against the plan meant the band could not
      // fire inside the plan's own horizon. `component-states.html` puts the
      // whole answer under "Where there is none": the Tasks screen has no
      // skeleton, and a stale forecast is said out loud on this strip instead.
      lastKnown: lastForecastDateBy(input.season, shown),
      reachability: input.reachability,
      saveFailed: input.saveFailed,
      refusedJob: input.refusedJob,
      replan: input.season.replan,
    }),
  };
}
