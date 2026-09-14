import {
  taskWindowState,
  type HeldNote,
  type RainCoversWateringReason,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';
import { synthesise, workGroupOf } from '@trellis/task-engine';

import { HELD_SENTENCE } from '../held/spoken';
import { answersOn, settledBefore, type AnswerLog } from '../record/answers';
import { dayBounds, monthAfter, monthKey } from './calendar';
import { NOTHING_CLOSING_CLAUSE, THIS_MONTH, beforeMonth, restReasonLine } from './copy';
import { dayOf, lastDate, type Season, type SeededDay } from './season';
import { daysLeft } from './window';

/**
 * The day's stack: which jobs it holds, in what order, and how much is behind it.
 *
 * The design system's season screen is one job at a time out of a short stack.
 * Four rules make that defensible and all four are here rather than in a screen,
 * because they are behaviour: the stack is capped, it is ordered once, a job
 * still asking is carried forward for as long as its window runs, and one the
 * gardener has answered leaves. Everything it holds back is counted rather than
 * hinted at.
 */

/**
 * How many jobs the day's stack draws.
 *
 * Four is the cap the season screen is built around: a day is one job at a time
 * out of a short stack, not a list to work through. Everything past it is
 * counted as held back rather than dropped.
 */
const DAY_MAX_CARDS = 4;

/**
 * The longest window that still counts as closing this week.
 *
 * Read twice: it ranks a job on the day, and it is what the quiet day's reason
 * means by "this week". Two definitions of that phrase would let the order and
 * the sentence disagree about the same job for a reason nobody could see.
 *
 * Counted to the last day the job can be done on, which is what `daysLeft`
 * answers. Counting to the window's end instant instead put the boundary a day
 * early, so a job with a week left ranked as an open window and a week with one
 * job closing on its last day still said nothing was closing.
 */
const CLOSING_WITHIN_DAYS = 7;

/**
 * What the design system's ordering ranks a job by, lowest first.
 *
 * From the season screen card: weather-forced work, then late work, then a
 * window closing this week, then an open window. The reason weather sits above
 * late is stated there too: a missed one loses a plant, not a week.
 */
const RANK = { weather: 0, late: 1, closing: 2, open: 3 } as const;

/** One job's place in that order. */
function rankOf(task: Task, at: Date): number {
  if (task.weather_dependent) return RANK.weather;
  if (taskWindowState(task, at) === 'overdue') return RANK.late;
  return daysLeft(task, at) <= CLOSING_WITHIN_DAYS ? RANK.closing : RANK.open;
}

/**
 * The order the day hands its jobs over in.
 *
 * Rank first, then the harder deadline, then the higher urgency, so two jobs of
 * the same kind are separated by the thing that actually distinguishes them.
 * The identifier breaks the last tie, because an order that depends on input
 * order is an order that can change between two reads of the same day.
 */
function compareForDay(left: Task, right: Task, at: Date): number {
  const byRank = rankOf(left, at) - rankOf(right, at);
  if (byRank !== 0) return byRank;
  const byDeadline = left.window_end.getTime() - right.window_end.getTime();
  if (byDeadline !== 0) return byDeadline;
  const byUrgency = right.urgency - left.urgency;
  return byUrgency === 0 ? left.id.localeCompare(right.id) : byUrgency;
}

/** Every candidate the season released on or before a date. */
function releasedBy(season: Season, date: string): readonly TaskCandidate[] {
  return season.days.filter((day) => day.date <= date).flatMap((day: SeededDay) => day.released);
}

/** True when a window covers any part of the day, on the engine's own boundaries. */
function coversDay(candidate: TaskCandidate, date: string): boolean {
  const bounds = dayBounds(date);
  if (bounds === null) return false;
  return (
    candidate.window_start.getTime() < bounds.to.getTime() &&
    candidate.window_end.getTime() > bounds.from.getTime()
  );
}

/**
 * Whether a job released on or before a day is still asking on it.
 *
 * Two conditions, and they are two different facts. The window still covering
 * the day is what carries an unanswered job forward, which is the whole reason
 * a day reads every earlier day's releases rather than only its own: a job that
 * can still be done has to keep asking until it is. No settled answer behind it
 * is what stops the same carry-forward holding a job the gardener has already
 * dealt with, which the captain settled on 19 August 2026: an answered job
 * leaves the day. See `settledBefore` for why the day it was answered on is the
 * one day it does not leave.
 *
 * @param candidate - One job the season released on or before the day.
 * @param date - The day being built, in `YYYY-MM-DD` form.
 * @param settled - The jobs an answer closed before that day.
 * @returns True when the day should hand it over.
 */
function stillAsking(
  candidate: TaskCandidate,
  date: string,
  settled: ReadonlySet<string>,
): boolean {
  return !settled.has(candidate.id) && coversDay(candidate, date);
}

/** The three fields that say which piece of work a job is, on a task or a candidate alike. */
export type JobIdentity = Pick<TaskCandidate, 'template_id' | 'planting_id' | 'garden_space_id'>;

/**
 * What tells one job from another across days.
 *
 * A watering job re-issued every morning is one job the gardener still has to
 * do, not five. The engine keys a candidate on the day it was generated, so what
 * identifies the work itself is the piece of work and the plant. A job with no
 * planting behind it belongs to a space, and the space is what separates two of
 * them.
 *
 * **The piece of work and not the template it was written from.** Several
 * families re-issue one job under a second template as the day changes around
 * it: a hardening-off run walks four of them over a fortnight, an acquisition
 * takes `acquire.seed.sowing_open` the morning its sowing arrives, an outdoor
 * watering flips to `keep_it_even` the day the plant reaches a stage its record
 * names a consistency fault at, and *is it finished* takes the combined body
 * once its second trigger fires. Keyed on the template, every one of those
 * changed identity overnight while the gardener went on holding one job: the
 * sheet drew a run as four rows, the counted line reported it as work still held
 * back while the gardener was looking at that very card, and the task detail view
 * told a gardener the day had moved on from a card that day was showing. `workGroupOf` is the catalogue's own statement of which templates
 * are one job, and it is the same statement `isTheSameJob` reads in the engine.
 *
 * **It is the plant and not the subject grain the engine folds on.** A frost card
 * is about a container and a watering card about a crop in one, so two of them
 * naming two plants in one bed are one job to the validator and two here. That is
 * the older difference and it is left standing rather than closed in passing:
 * every reader here holds a candidate and no space, and moving the fold would
 * change what the sheet, the counted line and the removal count each say about a
 * bed. See `jobSubjectKey` in the engine.
 *
 * Exported because the season sheet counts rows the same way. The sheet's own
 * count and the counted line under the day are answers to two different
 * questions, but both are counts of jobs, and two definitions of one job would
 * make the two numbers disagree for a reason nobody could see.
 *
 * @param job - A candidate or a written task.
 * @returns The key the work itself is identified by.
 */
export function jobKey(job: JobIdentity): string {
  return `${workGroupOf(job.template_id)}|${job.planting_id ?? job.garden_space_id}`;
}

/** Everything one reading of the open jobs is taken from. */
export interface OpenJobsInput {
  readonly season: Season;
  /** The day to read, in `YYYY-MM-DD` form. */
  readonly date: string;
  /**
   * The day the gardener is standing in, in `YYYY-MM-DD` form.
   *
   * The same day as `date` in every season that reaches today, and the two part
   * only where a stale season shows its last known day instead. It is named
   * separately because a deferral is scoped to the day it was given, which is
   * the reading `dayScreen` takes for the same reason.
   */
  readonly today: string;
  /** The instant inside `date` to derive window states at. */
  readonly at: Date;
  readonly units: UnitPreferences;
  /**
   * Everything the gardener has answered, which is what says a job released
   * earlier has nothing left to ask.
   */
  readonly log: AnswerLog;
}

/**
 * Every job still asking on a day, in the order the day would hand them over.
 *
 * Two readings of the answer log, and both of them are needed. `settledBefore`
 * is what the stack itself takes, and it deliberately keeps a job answered today
 * on the day that answered it, so the card cannot vanish under the gardener's
 * own finger and the day can count it into its own progress. `answersOn` is the
 * second reading, and it is what the Tasks screen lays over that stack to decide
 * which card is on the stage: a job answered today is behind the gardener.
 *
 * A caller asking "what is still asking" wants both, which is why they are taken
 * here rather than left to each caller to remember. The Tasks screen is the one
 * surface that needs the two apart, and it reads `buildDay` and `answersOn` for
 * exactly that reason; everything else asking which part of the garden is asking
 * gets the honest answer from this one function.
 *
 * The cap belongs to the screen that paces the work and not to the list itself,
 * so nothing is dropped here for volume: the Tasks screen takes the first four,
 * and the Garden tab takes all of them because it is answering a different
 * question.
 *
 * @param input - The season, the two days, the instant, the settings and the log.
 * @returns The jobs, ordered and uncapped.
 */
export function jobsOn(input: OpenJobsInput): readonly Task[] {
  const answers = answersOn(input.log, input.today);
  const stack = orderedStack(input.season, input.date, input.at, input.units, input.log);
  return stack.filter((task) => answers[task.id] === undefined);
}

/** The full ordered stack for a day, before the cap takes anything off it. */
function orderedStack(
  season: Season,
  date: string,
  at: Date,
  units: UnitPreferences,
  log: AnswerLog,
): Task[] {
  const settled = settledBefore(log, date);
  const seen = new Set<string>();
  const tasks: Task[] = [];
  for (const candidate of releasedBy(season, date)) {
    if (seen.has(candidate.id) || !stillAsking(candidate, date, settled)) continue;
    seen.add(candidate.id);
    tasks.push(synthesise(candidate, at, units));
  }
  return tasks.sort((left, right) => compareForDay(left, right, at));
}

/**
 * Everything the season still holds that this day is not showing.
 *
 * Counted as distinct jobs rather than as rows, because the same watering job
 * appearing on four mornings is one thing the gardener has left to do. What is
 * already on today's screen is excluded, so the number never counts a card the
 * gardener is looking at.
 */
function heldBackCount(
  season: Season,
  date: string,
  shown: readonly Task[],
  droppedByCap: readonly Task[],
): number {
  const onScreen = new Set(shown.map(jobKey));
  const held = new Set<string>();
  for (const task of droppedByCap) {
    const key = jobKey(task);
    if (!onScreen.has(key)) held.add(key);
  }
  for (const day of season.days) {
    if (day.date <= date) continue;
    for (const candidate of day.released) {
      const key = jobKey(candidate);
      if (!onScreen.has(key)) held.add(key);
    }
  }
  return held.size;
}

/**
 * The horizon that count was taken over, as the counted line names it.
 *
 * `heldBackCount` walks every day of the season after the one being shown, so
 * the honest horizon is the end of the season and never the end of the week. A
 * season that runs out inside the month being looked at is stated as this
 * month, and one that runs past it names the month it all falls before. Both
 * are true of the same count; the first is simply the tighter of the two, and
 * the design system draws both.
 */
function heldBackHorizon(season: Season, date: string): string {
  const last = lastDate(season) ?? date;
  return monthKey(last) === monthKey(date) ? THIS_MONTH : beforeMonth(monthAfter(last));
}

/** The next dated thing: which day, and the job that leads it. */
export interface NextThing {
  /** The calendar date it falls on. */
  readonly date: string;
  /** The job's own headline, as the engine wrote it. */
  readonly headline: string;
}

/**
 * The first day after this one that has any work on it, and what leads it.
 *
 * Each later day is ordered at its own start rather than at the current instant,
 * because a job that is routine on Thursday is not late merely because it is
 * being looked at from Monday.
 */
function nextThing(
  season: Season,
  date: string,
  units: UnitPreferences,
  log: AnswerLog,
): NextThing | null {
  for (const day of season.days) {
    if (day.date <= date) continue;
    const bounds = dayBounds(day.date);
    if (bounds === null) continue;
    // Each day settles its own answers, so the log is handed on rather than the
    // set derived from it: a job answered this morning is behind the gardener
    // by tomorrow, and naming it as the next dated thing would be the same
    // over-count one day further out.
    const first = orderedStack(season, day.date, bounds.from, units, log)[0];
    if (first !== undefined) return { date: day.date, headline: first.headline };
  }
  return null;
}

/**
 * Whether any window the season holds closes between a day and the end of its
 * week.
 *
 * Every candidate the season carries, answered or not, which is deliberately
 * unlike the stack above. A job the gardener has already dealt with still has a
 * window, and counting it can only hold the sentence back rather than let it say
 * something untrue, which is the right way round for a line whose whole job is
 * to justify a screen with nothing on it. So the answered job that no longer
 * fills the day can still keep the day from claiming nothing is closing, and
 * that asymmetry is the safe direction rather than an oversight.
 */
function anythingClosingThisWeek(season: Season, date: string): boolean {
  const from = dayBounds(date)?.from ?? new Date(0);
  return season.days.some((day) =>
    day.released.some((candidate) => {
      const left = daysLeft(candidate, from);
      return left >= 0 && left <= CLOSING_WITHIN_DAYS;
    }),
  );
}

/**
 * The rain half of the quiet day's reason, or null where the day cannot say it.
 *
 * Two rules, and the second is what stops the sentence overclaiming. A day
 * carrying any `watered_recently` note is a day where a can covered part of the
 * watering, and "rain covers the watering" is a claim about the watering, all of
 * it, so the half is withheld rather than narrowed. That is the same direction
 * the closing half is already withheld in: silent beats untrue.
 *
 * The largest horizon of the day's rain holds and never the first or the
 * smallest, because it is the only figure true of every plant the one sentence
 * speaks for: each of them had its rain inside its own horizon, so each of them
 * had it inside the longest.
 *
 * @param held - Every held reason the day carried, across every space.
 * @returns The clause, or null where rain is not the whole story.
 */
function rainClauseFor(held: readonly HeldNote[]): string | null {
  if (held.some((note) => note.reason.kind === 'watered_recently')) return null;
  const rain = held.flatMap((note) =>
    note.reason.kind === 'rain_covers_watering' ? [note.reason] : [],
  );
  const furthest = rain.reduce<RainCoversWateringReason | null>(
    (widest, reason) =>
      widest !== null && widest.forecast_days >= reason.forecast_days ? widest : reason,
    null,
  );
  return furthest === null ? null : HELD_SENTENCE.rain_covers_watering(furthest);
}

/**
 * Why nothing is needed, for a day with nothing on it.
 *
 * `scenario-quiet-day.html` puts three things under the ringed check and this is
 * the middle one: the sentence, the reason, and the next dated thing. A quiet day
 * that does not justify itself is the failure the card is written against.
 *
 * Two halves, and the day states each one it can stand behind. The closing half
 * is dropped where the season has a window closing inside the week, because the
 * sentence would then be false, and that is exactly the case the next dated thing
 * already names. The rain half is dropped where the day held no rain or where a
 * watering can is part of the answer. A day that can stand behind neither says
 * nothing at all.
 *
 * @param season - The season the day is read out of.
 * @param date - The day being shown, in `YYYY-MM-DD` form.
 * @param held - Every held reason that day carried, across every space.
 * @returns The reason, or null where the app holds none it can state.
 */
function restReasonFor(season: Season, date: string, held: readonly HeldNote[]): string | null {
  const rain = rainClauseFor(held);
  return restReasonLine([
    ...(rain === null ? [] : [rain]),
    ...(anythingClosingThisWeek(season, date) ? [] : [NOTHING_CLOSING_CLAUSE]),
  ]);
}

/** A day of the season, ready for the screen to draw. */
export interface DayStack {
  /** The calendar date this stack belongs to. */
  readonly date: string;
  /** The jobs the day hands over, in order, capped. */
  readonly tasks: readonly Task[];
  /** How many distinct jobs are being held back, on this day and later ones. */
  readonly heldBack: number;
  /**
   * How far that count reaches, as the counted line states it. It is the
   * horizon `heldBack` was taken over, and the two must never be stated apart.
   */
  readonly heldBackHorizon: string;
  /** The next dated thing, for the finished and the quiet day. */
  readonly next: NextThing | null;
  /**
   * Why nothing is needed, which only the quiet day states. Null where the app
   * holds no reason it can stand behind.
   */
  readonly restReason: string | null;
}

/**
 * Builds one day's stack out of the season.
 *
 * The cap is the design system's own `dayMaxCards`: four cards is the most the
 * screen will ever show in a day, and the fifth job is held back so that the
 * season decides the pace rather than the gardener.
 *
 * @param season - The seeded season.
 * @param date - The day to build, in `YYYY-MM-DD` form.
 * @param at - The instant inside that day to derive window states at.
 * @param units - The gardener's two unit settings, which the copy is rendered in.
 * @param log - Everything the gardener has answered, which is what says a job
 *        released earlier has nothing left to ask.
 * @returns The stack, or null when the season knows nothing about that day.
 */
export function buildDay(
  season: Season,
  date: string,
  at: Date,
  units: UnitPreferences,
  log: AnswerLog,
): DayStack | null {
  const day = dayOf(season, date);
  if (day === null) return null;
  const ordered = orderedStack(season, date, at, units, log);
  const tasks = ordered.slice(0, DAY_MAX_CARDS);
  return {
    date,
    tasks,
    heldBack: heldBackCount(season, date, tasks, ordered.slice(DAY_MAX_CARDS)),
    heldBackHorizon: heldBackHorizon(season, date),
    next: nextThing(season, date, units, log),
    restReason: restReasonFor(season, date, day.held),
  };
}
