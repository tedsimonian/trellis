import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  Forecast,
  ForecastDay,
  GardenSpace,
  SpacePurpose,
  TaskCandidate,
} from '@trellis/domain';

import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededDay,
  type WireSeededSeason,
} from '../generated/seeded-season';

/**
 * The season the app draws from, and the one place a wire shape becomes a
 * domain shape.
 *
 * Today the wire is a generated module: `tools/season-seed` runs the real engine
 * over the curated data one day at a time and writes down what it released. The
 * app has no scheduler and no database read yet, so this stands in for both.
 *
 * When the scheduler lands, the rows arrive from Supabase in exactly this shape,
 * with the two window dates as ISO strings, and only `loadSeason` changes.
 * Everything above it already reads a domain type.
 */

/** One day of the season, with its candidates in the shape the engine speaks. */
export interface SeededDay {
  /** The calendar date, in the garden's own timezone. */
  readonly date: string;
  /** What the engine released into this day, in generation order. */
  readonly released: readonly TaskCandidate[];
}

/** Everything the app was given about the seeded garden. */
export interface Season {
  readonly space: GardenSpace;
  /**
   * The curated record behind every crop this garden has planted.
   *
   * A map rather than the artefact's object, because every reader wants one
   * record by slug and none of them wants to know that a missing key and an
   * inherited property look the same on a plain object.
   */
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly days: readonly SeededDay[];
}

/** Turns the two window dates back into instants. */
function reviveCandidate(wire: WireCandidate): TaskCandidate {
  return {
    ...wire,
    window_start: new Date(wire.window_start),
    window_end: new Date(wire.window_end),
  };
}

function reviveDay(wire: WireSeededDay): SeededDay {
  return { date: wire.date, released: wire.released.map(reviveCandidate) };
}

/**
 * The wire season as domain types.
 *
 * @param wire - The season as it was written down.
 * @returns The same season, with every window as an instant.
 */
function reviveSeason(wire: WireSeededSeason): Season {
  return {
    space: wire.space,
    crops: new Map(Object.entries(wire.crops)),
    climate: wire.climate,
    climateWarning: wire.climateWarning,
    forecast: wire.forecast,
    days: wire.days.map(reviveDay),
  };
}

/**
 * The season the app opens on before anybody has grown anything.
 *
 * The seeded garden, which is what the visual harness photographs and what a
 * developer sees with no store on the device. A gardener never reaches it:
 * onboarding writes their own season and `use-season.ts` is what reads it.
 *
 * @returns The seeded season, revived.
 */
export function loadSeason(): Season {
  return reviveSeason(SEEDED_SEASON);
}

/**
 * A stored season as domain types.
 *
 * The seam the whole file exists for. Onboarding writes a season down in the
 * wire shape, exactly as `tools/season-seed` writes the seeded one and exactly
 * as Supabase will hand one over, and this is where it becomes something the
 * app can draw.
 *
 * @param wire - The season as it was stored.
 * @returns The same season, with every window as an instant.
 */
export function seasonFromWire(wire: WireSeededSeason): Season {
  return reviveSeason(wire);
}

/**
 * The stored season with one space's purpose changed.
 *
 * The wire and not the drawn season, because the wire is what is written back
 * to the device and rebuilding one from the other would be a second shape of
 * the same thing. Nothing else moves: `garden-plot.html` is explicit that
 * changing this answer "changes what is offered next and nothing else", so a
 * bed that was for food and is now for flowers keeps its radishes, its tasks
 * and its diary, and every one of them is carried over untouched.
 *
 * A space the identifier does not name leaves the season exactly as it was, and
 * returning the same object is what stops the write effect firing on a change
 * that did not happen.
 *
 * @param wire - The season as it is stored.
 * @param spaceId - Which space the gardener was looking at.
 * @param purpose - What they just said it is for.
 * @returns The season, with that answer on that space.
 */
export function withSpacePurpose(
  wire: WireSeededSeason,
  spaceId: string,
  purpose: SpacePurpose,
): WireSeededSeason {
  if (wire.space.id !== spaceId) return wire;
  return { ...wire, space: { ...wire.space, purpose } };
}

/**
 * The season's own day for a calendar date, or null when it has none.
 *
 * @param season - The season.
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day, or null.
 */
export function dayOf(season: Season, date: string): SeededDay | null {
  return season.days.find((day) => day.date === date) ?? null;
}

/**
 * The forecast row for a calendar date, or null when the recording has none.
 *
 * @param season - The season.
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The row, or null.
 */
export function weatherOf(season: Season, date: string): ForecastDay | null {
  return season.forecast.days.find((day) => day.date === date) ?? null;
}

/**
 * The last calendar date the season knows anything about.
 *
 * @param season - The season.
 * @returns The date in `YYYY-MM-DD` form, or null for a season with no days.
 */
export function lastDate(season: Season): string | null {
  return season.days.at(-1)?.date ?? null;
}
