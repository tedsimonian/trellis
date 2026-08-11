import { guardFrostDates } from '@trellis/climate';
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
} from '@trellis/domain';
import { generateCandidates, synthesise, validateCandidates } from '@trellis/task-engine';
import type { CropRecord } from '@trellis/crop-schema/pure';

/**
 * The garden the phone app seeds itself with, and the week it is seeded for.
 *
 * Three files have to agree and this is where they are named together: the
 * space fixture, the weather recording for the same cell and first day, and the
 * plantings inside the fixture, which are dated around that day. Move one and
 * move all three, then regenerate.
 *
 * This is a placeholder for two things that do not exist yet. Onboarding will
 * ask a gardener for their own space, and the scheduler will run this same
 * engine nightly against a live forecast. Until both land, the app has to open
 * on something.
 */
export const SEED = {
  /** Resolved against `data/`, exactly as `pnpm simulate --space` resolves it. */
  spaceFile: 'fixtures/minneapolis-app-seed.yaml',
  /** The first day of the committed recording, which is day one of the season. */
  firstDay: '2026-08-09',
} as const;

/** One day of the seeded season, and what the engine released into it. */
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
  /** The derived cell, before the terrain guard runs. */
  readonly climate: ClimateCell;
  readonly forecast: Forecast;
}

/** A replayed season, and the two derived values the app needs alongside it. */
export interface ReplayedSeason {
  readonly days: readonly SeededDay[];
  /** The cell the season was planned against, which is the guarded one. */
  readonly climate: ClimateCell;
  /** What the terrain guard said, or null where it had nothing to say. */
  readonly climateWarning: string | null;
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
 * The recording as a forecast issued on one of its own days.
 *
 * The engine reads `forecast.days` as the days ahead of it: it slices a cadence
 * off the front, and it looks for a run of hot days from the first row onward.
 * A recording replayed a day at a time has to honour that, or day five plans
 * against weather that happened on day one and warns about a heat run that has
 * already passed.
 *
 * The horizon shortens as the week runs out, which is honest. A recording holds
 * one forecast, so the last day of it knows about one day.
 */
function forecastFrom(forecast: Forecast, date: string): Forecast {
  const start = forecast.days.findIndex((day) => day.date === date);
  return { ...forecast, days: start < 0 ? [] : forecast.days.slice(start) };
}

/**
 * Runs the engine forward over every day the recording covers.
 *
 * This is the scheduler, in the only form it exists in today: one generation
 * pass per day, carrying the tasks it released into the next day so duplicate
 * suppression and the volume cap see the same history they will see in
 * production. Nothing here reads a clock; the day being generated for comes
 * from the recording.
 *
 * @param input - The space, the crops, the derived cell and the recording.
 * @returns The season, the guarded cell, its warning and the units used.
 */
export function replaySeason(input: SeasonInput): ReplayedSeason {
  const { cell: climate, warning: climateWarning } = guardFrostDates(input.climate);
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
      climate,
      forecast: forecastFrom(input.forecast, day.date),
      // The seeded garden is a fixture and nobody stands behind it, so there is
      // no answer to onboarding step 6 to read. The scheduler that replaces
      // this replay reads a real profile, where the column is NOT NULL and a
      // band always exists. The count beside it is computed either way, so the
      // stand-in stays faithful to what the scheduler will do with it.
      timeBudget: null,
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

  return { days, climate, climateWarning, units };
}
