import {
  FORECAST_HORIZON_DAYS,
  WEEKLY_RELEASE_WINDOW_DAYS,
  addDays,
  defaultUnitPreferences,
  parseIsoDate,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type JudgedCandidate,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { generateCandidates, type HeldCandidate } from './generate.js';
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
 * Two bounds, and the second one only became visible when a whole season was
 * replayed. The front of the slice is the day being generated for. The back is
 * `FORECAST_HORIZON_DAYS`, because a recording longer than a forecast would
 * otherwise hand the engine foresight no forecast could ever have had: a season
 * recording is 200 days of measured weather, and without this bound the day it
 * opens on would plan against every frost and every heat run until October.
 * With a seven day recording the bound never binds, which is why the seeded
 * season is unchanged by it.
 *
 * Inside the horizon the slice still shortens as the recording runs out, which
 * is honest. A forecast holds one issue, so the last day of it knows about one
 * day.
 */
function forecastFrom(forecast: Forecast, date: string): Forecast {
  const start = forecast.days.findIndex((day) => day.date === date);
  if (start < 0) return { ...forecast, days: [] };
  return { ...forecast, days: forecast.days.slice(start, start + FORECAST_HORIZON_DAYS) };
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
    const outcome = runDay({
      at,
      units,
      space: input.space,
      crops: input.crops,
      climate: input.climate,
      forecast: forecastFrom(input.forecast, day.date),
      timeBudget: input.timeBudget ?? null,
      openTasks: carried,
      // Empty, and it is a statement rather than a stub. This replay has nobody
      // in the garden: it walks a forecast forward to show what a season looks
      // like, and it is what a gardener's first season is built from the moment
      // they finish onboarding. A confirmation asks somebody what they did about
      // a job, so raising one here would be asking about a job that was never
      // offered to anybody, on a day before the garden existed. The season
      // simulator is the caller with a gardener in it, and it fills this.
      unanswered: [],
      releasedThisWeek: releasedInTheWeekBefore(releasedSoFar, at),
    });
    open = [...carried, ...outcome.tasks];
    releasedSoFar = [...releasedSoFar, ...outcome.tasks];
    days.push({ date: day.date, released: outcome.released });
  }

  return { days, units };
}

/** Everything one day of the pass needs. The caller holds the state between days. */
export interface DayInput {
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  /** Already sliced to this day and capped at the forecast horizon. */
  readonly forecast: Forecast;
  readonly timeBudget: WeeklyTimeBudget | null;
  /** Tasks still open at the start of the day, for suppression and the cap. */
  readonly openTasks: readonly Task[];
  /**
   * Tasks whose window closed with nothing said, which is what the engine asks
   * about. See `GenerationContext.unanswered`.
   */
  readonly unanswered: readonly Task[];
  readonly releasedThisWeek: number;
}

/** What one day of the pass produced, before anybody has answered any of it. */
export interface DayOutcome {
  /** Candidates the validator let through, in generation order. */
  readonly released: readonly TaskCandidate[];
  /** The same candidates with their language written, which is what a gardener sees. */
  readonly tasks: readonly Task[];
  /** Every rule that declined to produce a candidate, and why. */
  readonly held: readonly HeldCandidate[];
  /** Every candidate the validator judged, released or refused, with its reason. */
  readonly judged: readonly JudgedCandidate[];
}

/**
 * One day of the pass: generate, validate, write the language.
 *
 * Exported because two callers now need the day rather than the season.
 * `replaySeason` above walks a forecast with nobody in the garden, and
 * `pnpm simulate:season` walks a whole recorded year with a scripted gardener
 * answering and ignoring what comes out. Both have to be the same three steps
 * in the same order against the same context, or the season the simulator
 * measures is not the season the product would have produced.
 *
 * It holds no state at all. Which tasks are still open, how many were released
 * this week and what the gardener did about any of them are the caller's, which
 * is what lets the simulator take tasks out of the open set as they are
 * answered and lets the seeded replay leave them all in.
 *
 * @param input - The context for one day, with the state already worked out.
 * @returns What the day released, held and refused.
 */
export function runDay(input: DayInput): DayOutcome {
  const context = { ...input, releasedToday: 0 };
  const { candidates, held } = generateCandidates(context);
  const { validated, judged } = validateCandidates(context, candidates);
  return {
    released: validated,
    tasks: validated.map((candidate) => synthesise(candidate, input.at, input.units)),
    held,
    judged,
  };
}
