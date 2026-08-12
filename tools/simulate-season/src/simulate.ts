import {
  FORECAST_HORIZON_DAYS,
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type Task,
  type TaskFamily,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';
import { runDay, type HeldCandidate } from '@trellis/task-engine';

import { dayOffset, skipsForTheWeekend, willDo, type BehaviourName } from './behaviour.js';

/**
 * A whole season, walked one day at a time with a scripted gardener in it.
 *
 * The pass itself is the engine's, through `runDay`, which is the same three
 * steps in the same order that the seeded season and the phone both run. What
 * this adds is the two things a single day cannot show: a gardener who answers
 * some of what they are handed and ignores the rest, and a count of what came
 * out over two hundred days rather than one.
 *
 * Nothing here reads a clock. The day being simulated comes from the recording,
 * which is what makes a run reproducible from its seed and its dates alone.
 */

/** What one status change was, and who decided it. */
export type Outcome = 'completed' | 'expired';

/** One task and what became of it. */
export interface Resolution {
  readonly task: Task;
  readonly family: TaskFamily;
  /** The day it was released. */
  readonly releasedOn: string;
  /** What became of it, or null while its window is still open at the end of the run. */
  readonly outcome: Outcome | null;
  /**
   * Who decided, in the vocabulary `task_status_events.actor` already uses.
   *
   * A completion is always the gardener. An expiry is always the engine here,
   * and that is a limitation of this slice rather than of the model: a
   * user-actor expiry is somebody answering "no, and I will not", which the
   * product can only hear through the `observe.confirm` family, and that family
   * has no rule yet. The report says so rather than leaving the reader to
   * assume the engine is guessing less often than it is.
   */
  readonly actor: 'user' | 'engine' | null;
  /** The day the outcome landed. */
  readonly on: string | null;
}

/** Everything a run needs, assembled by the caller that did the reading. */
export interface SeasonRun {
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** The cell to plan against, after the terrain guard has run. */
  readonly climate: ClimateCell;
  /** A whole-season recording, longer than any forecast. */
  readonly recording: Forecast;
  readonly units: UnitPreferences;
  readonly timeBudget: WeeklyTimeBudget | null;
  readonly behaviour: BehaviourName;
  readonly seed: string;
  /** The first day to simulate, or the recording's own first day. */
  readonly from?: string | undefined;
  /** The last day to simulate, or the recording's own last day. */
  readonly to?: string | undefined;
}

/** What a whole run produced. */
export interface SeasonResult {
  readonly days: readonly string[];
  readonly resolutions: readonly Resolution[];
  readonly held: readonly HeldCandidate[];
  /** Every candidate the validator refused, with the reason it gave. */
  readonly rejections: readonly { readonly family: TaskFamily; readonly reason: string }[];
  /** How many candidates the generator produced in total, released or not. */
  readonly candidates: number;
}

/** Milliseconds in one day, for turning a window length into whole days. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * The recording as a forecast issued on one of its own days.
 *
 * The same slice `replaySeason` takes, and it has to be: a season recording is
 * hundreds of days of measured weather, and the engine reads `forecast.days` as
 * the days ahead of it. Handed the lot, the first day of the run would plan
 * against every frost between March and October.
 */
function forecastOn(recording: Forecast, date: string): Forecast {
  const start = recording.days.findIndex((day) => day.date === date);
  if (start < 0) return { ...recording, days: [] };
  return { ...recording, days: recording.days.slice(start, start + FORECAST_HORIZON_DAYS) };
}

/** The dates a run covers, bounded by the recording and by whatever was asked for. */
export function datesOf(run: SeasonRun): readonly string[] {
  const all = run.recording.days.map((day) => day.date);
  const from = run.from ?? all[0] ?? '';
  const to = run.to ?? all.at(-1) ?? '';
  return all.filter((date) => date >= from && date <= to);
}

/** How many whole days a task's window spans, at least one. */
function windowDays(task: Task): number {
  const span = (task.window_end.getTime() - task.window_start.getTime()) / MILLISECONDS_PER_DAY;
  return Math.max(1, Math.round(span));
}

/** A task still worth suppressing a duplicate against, and still worth answering. */
function stillOpen(entry: Resolution, at: Date): boolean {
  return entry.outcome === null && entry.task.window_end.getTime() >= at.getTime();
}

/** How many tasks were released in the trailing week, which is what the budget counts. */
function releasedInTheWeekBefore(resolutions: readonly Resolution[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return resolutions.filter((entry) => entry.task.created_at.getTime() > from).length;
}

/**
 * Whether the gardener does this task today.
 *
 * Two questions and they are asked in this order on purpose. The first is
 * whether they ever get to it, which is decided once for the task. The second
 * is whether today is the day, which spreads the work across the window. The
 * weekend rule sits last because it is about the day rather than about the
 * task: a watering job whose chosen day lands on a Saturday is not done at all,
 * which is exactly the shape plan section 12.4 describes.
 */
function doesItToday(run: SeasonRun, entry: Resolution, at: Date): boolean {
  if (!willDo(run.behaviour, run.seed, entry.task)) return false;
  const offset = dayOffset(run.behaviour, run.seed, entry.task, windowDays(entry.task));
  const chosen = addDays(parseIsoDate(entry.releasedOn), offset);
  if (formatIsoDate(chosen) !== formatIsoDate(at)) return false;
  return !skipsForTheWeekend(run.behaviour, entry.task, at);
}

/** Marks every task the gardener did today, in place. */
function applyAnswers(run: SeasonRun, resolutions: Resolution[], at: Date, date: string): void {
  resolutions.forEach((entry, index) => {
    if (!stillOpen(entry, at)) return;
    if (!doesItToday(run, entry, at)) return;
    resolutions[index] = { ...entry, outcome: 'completed', actor: 'user', on: date };
  });
}

/**
 * Expires every task whose window has closed with nothing said about it.
 *
 * Plan section 5.10 step 3: no answer inside the window is an assumption rather
 * than a fact, so it is written with `actor = 'engine'` and the reason
 * `window_elapsed_no_response`. Counting these is the metric section 5.10 asks
 * for, which is how often the product is talking to itself.
 */
function expireClosed(resolutions: Resolution[], at: Date, date: string): void {
  resolutions.forEach((entry, index) => {
    if (entry.outcome !== null) return;
    if (entry.task.window_end.getTime() >= at.getTime()) return;
    resolutions[index] = { ...entry, outcome: 'expired', actor: 'engine', on: date };
  });
}

/**
 * Runs the engine forward over a whole recorded season, with a gardener in it.
 *
 * @param run - The garden, the recording, the profile and the seed.
 * @returns Every task the season released and what became of each one.
 */
export function simulateSeason(run: SeasonRun): SeasonResult {
  const dates = datesOf(run);
  const resolutions: Resolution[] = [];
  const held: HeldCandidate[] = [];
  const rejections: { family: TaskFamily; reason: string }[] = [];
  let candidates = 0;

  for (const date of dates) {
    const at = parseIsoDate(date);
    expireClosed(resolutions, at, date);

    const outcome = runDay({
      at,
      units: run.units,
      space: run.space,
      crops: run.crops,
      climate: run.climate,
      forecast: forecastOn(run.recording, date),
      timeBudget: run.timeBudget,
      openTasks: resolutions.filter((entry) => stillOpen(entry, at)).map((entry) => entry.task),
      releasedThisWeek: releasedInTheWeekBefore(resolutions, at),
    });

    candidates += outcome.judged.length;
    held.push(...outcome.held);
    for (const judged of outcome.judged) {
      if (judged.status !== 'rejected') continue;
      rejections.push({
        family: judged.candidate.family,
        reason: judged.reason ?? 'no reason recorded',
      });
    }
    for (const [index, task] of outcome.tasks.entries()) {
      resolutions.push({
        task,
        family: outcome.released[index]?.family ?? 'observe.confirm',
        releasedOn: date,
        outcome: null,
        actor: null,
        on: null,
      });
    }

    applyAnswers(run, resolutions, at, date);
  }

  // One last sweep, so a task released on the final day with a window that has
  // already closed is not reported as still open.
  const lastDate = dates.at(-1);
  if (lastDate !== undefined)
    expireClosed(resolutions, addDays(parseIsoDate(lastDate), 1), lastDate);

  return { days: dates, resolutions, held, rejections, candidates };
}

/** The Monday-anchored week a date falls in, for the busiest and quietest counts. */
export function weekOf(date: string): string {
  const at = parseIsoDate(date);
  // `getUTCDay` counts Sunday as zero, and a week that starts on Sunday would
  // split a weekend across two buckets, which is the one thing the realistic
  // profile is about.
  const backToMonday = (at.getUTCDay() + 6) % 7;
  return formatIsoDate(addDays(at, -backToMonday));
}

/** How many days apart two dates are, for the run's own summary line. */
export function spanDays(from: string, to: string): number {
  return differenceInDays(parseIsoDate(from), parseIsoDate(to)) + 1;
}
