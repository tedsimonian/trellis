import {
  climateCellSchema,
  locationSchema,
  type ClimateCell,
  type Location,
} from '@trellis/domain';
import { z } from 'zod';

import type { Season } from '../day/season';

/**
 * The city a new garden space is planned against, and the rule that reads it.
 *
 * `screens-your-city.html` states the captain's decision of 24 August 2026 in
 * one line: changing the city affects new garden spaces only. "Your 5 beds are
 * planned against Minneapolis, and they keep it whatever you change this to."
 * So a bed carries the city it was created with for as long as it stands, and
 * this is the one answer a bed created after the change is built from.
 *
 * **Nothing here re-plans, and nothing here can.** A season is planned against
 * the cell it was planned against, and this file holds no season and produces
 * none: `cityOf` reads, and a change writes this and nothing else. That is the
 * whole of what makes the promise setting up prints keepable without a plan
 * moving under a gardener who is halfway through it.
 *
 * **The guarded cell, not the measurement.** The cell here is what the terrain
 * guard has already had its say about, because that is what plans a season and
 * what every screen states. The measurement behind it is written down by the
 * finder, in `garden/measured-cells.ts`, which is where a garden handed to the
 * account gets its cell from.
 *
 * **A gardener who has never changed anything has a city all the same.** It is
 * the one their garden is in, so `cityOf` falls back to the garden rather than
 * to nothing: every reader states a city from the day the garden exists, and a
 * change is what replaces it.
 */

/** Where a new bed is planned from, and what the record says about it. */
export interface AccountCity {
  /** The place itself, in the shape `garden_spaces.location` holds. */
  readonly location: Location;
  /** The cell it plans against, after the terrain guard has run. */
  readonly climate: ClimateCell;
  /** What the terrain guard said about it, or null where it said nothing. */
  readonly climateWarning: string | null;
}

/**
 * The stored shape, which is the three fields and nothing else.
 *
 * Strict, like every other stored shape in this app: a value that does not
 * parse is a value written by a build that is not this one, and the fallback
 * below is a city rather than a gap, so refusing it costs nothing.
 */
const accountCitySchema = z.strictObject({
  location: locationSchema,
  climate: climateCellSchema,
  climateWarning: z.string().nullable(),
});

/**
 * What the device holds, or null where it holds nothing this build can read.
 *
 * @param raw - Whatever came back from storage.
 * @returns The city, or null.
 */
export function accountCityFrom(raw: unknown): AccountCity | null {
  const parsed = accountCitySchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * The city a new bed would be planned against today.
 *
 * @param season - The gardener's own season, which carries the garden's own
 *        place and the cell it was planned against.
 * @param stored - What the gardener has changed the city to, or null where they
 *        have never changed it.
 * @returns The city.
 */
export function cityOf(season: Season, stored: AccountCity | null): AccountCity {
  if (stored !== null) return stored;
  return {
    // The first space, because a garden that has never been told otherwise is
    // in one place and every space in it carries the same one. `you/place.ts`
    // and `onboarding/carry-over.ts` have always read it this way.
    location: season.spaces[0].location,
    climate: season.climate,
    climateWarning: season.climateWarning,
  };
}
