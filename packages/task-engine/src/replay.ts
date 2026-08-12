import {
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  defaultUnitPreferences,
  parseIsoDate,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { generateCandidates } from './generate.js';
import { synthesise } from './synthesise.js';
import { validateCandidates } from './validate.js';

/**
 * The scheduler, in the only form it exists in today: one generation pass per
 * day of a forecast, carrying what it released into the next day.
 *
 * There are two callers and they are the reason this sits in the engine rather
 * than beside either of them. `tools/season-seed` replays a committed recording
 * at build time into the season the app opens on, and the phone runs the same
 * function over a live forecast the moment onboarding has a space to run it for.
 * Two copies of a scheduler would be two answers to what a gardener is asked to
 * do, so there is one.
 *
 * Nothing here reads a clock. The day being generated for comes from the
 * forecast, which is the same rule the generator itself is built on and the
 * reason a season can be replayed at all.
 *
 * The climate cell arrives already guarded. `guardFrostDates` lives in
 * `@trellis/climate`, which this package may not depend on, and the guard is a
 * judgement about a place rather than a step of the pass: the caller decides
 * what to plan against and this plans against it.
 */

/** One day of a replayed season, and what the engine released into it. */
export interface SeededDay {
  /** The calendar date, in the garden's own timezone. */
  readonly date: string;
  /** Candidates the validator let through on this day, in generation order. */
  readonly released: readonly TaskCandidate[];
}

/** Everything the replay needs, assembled by the caller that did the reading. */
export interface SeasonInput {
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** The cell the season is planned against, after the terrain guard has run. */
  readonly climate: ClimateCell;
  readonly forecast: Forecast;
  /**
   * How much time the gardener said they have in a week, or null where nobody
   * has been asked.
   *
   * Null for the seeded garden, which is a fixture with nobody behind it. A
   * gardener who has come through onboarding always has a band, because step 6
   * has no skip.
   */
  readonly timeBudget?: WeeklyTimeBudget | null;
}

/** A replayed season, and the units every figure in it was written in. */
export interface ReplayedSeason {
  readonly days: readonly SeededDay[];
  readonly units: UnitPreferences;
}

/**
 * Tasks still worth suppressing a duplicate against, at a given instant.
 *
 * A task whose window has closed is no longer open, so a candidate that would
 * repeat it is a new job rather than a duplicate. Keeping closed tasks in the
 * list would stall the season on day two.
 */
function stillOpen(tasks: readonly Task[], at: Date): readonly Task[] {
  return tasks.filter((task) => task.window_end.getTime() >= at.getTime());
}

/**
 * How many tasks were released in the week ending at a given instant.
 *
 * The count the weekly time budget is measured against, over the trailing
 * window `WEEKLY_RELEASE_WINDOW_DAYS` names. Every task in the list belongs to
 * the one gardener this replay is for, which is the scope the budget has: it is
 * their time, and a bed does not have any.
 *
 * @param tasks - Every task released so far, whether or not its window is open.
 * @param at - The instant the pass is running at.
 * @returns How many of them were released inside the window.
 */
function releasedInTheWeekBefore(tasks: readonly Task[], at: Date): number {
  const from = addDays(at, -WEEKLY_RELEASE_WINDOW_DAYS).getTime();
  return tasks.filter((task) => task.created_at.getTime() > from).length;
}

/**
 * The forecast as it would have been issued on one of its own days.
 *
 * The engine reads `forecast.days` as the days ahead of it: it slices a cadence
 * off the front, and it looks for a run of hot days from the first row onward.
 * A forecast replayed a day at a time has to honour that, or day five plans
 * against weather that happened on day one and warns about a heat run that has
 * already passed.
 *
 * The horizon shortens as the week runs out, which is honest. A forecast holds
 * one issue, so the last day of it knows about one day.
 */
function forecastFrom(forecast: Forecast, date: string): Forecast {
  const start = forecast.days.findIndex((day) => day.date === date);
  return { ...forecast, days: start < 0 ? [] : forecast.days.slice(start) };
}

/**
 * Runs the engine forward over every day the forecast covers.
 *
 * @param input - The space, the crops, the guarded cell, the forecast and the band.
 * @returns The season and the units it was written in.
 */
export function replaySeason(input: SeasonInput): ReplayedSeason {
  const units = defaultUnitPreferences(input.space.location.country);
  const days: SeededDay[] = [];
  let open: readonly Task[] = [];
  let releasedSoFar: readonly Task[] = [];

  for (const day of input.forecast.days) {
    const at = parseIsoDate(day.date);
    const carried = stillOpen(open, at);
    const context = {
      at,
      units,
      space: input.space,
      crops: input.crops,
      climate: input.climate,
      forecast: forecastFrom(input.forecast, day.date),
      timeBudget: input.timeBudget ?? null,
      openTasks: carried,
      releasedToday: 0,
      releasedThisWeek: releasedInTheWeekBefore(releasedSoFar, at),
    };
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);
    const released = validated.map((candidate) => synthesise(candidate, at, units));
    open = [...carried, ...released];
    releasedSoFar = [...releasedSoFar, ...released];
    days.push({ date: day.date, released: validated });
  }

  return { days, units };
}
