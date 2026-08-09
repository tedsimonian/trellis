import { z } from 'zod';

import { zoneSourceSchema } from './generated/enums.js';

/** Days in a leap year, the ceiling on a day-of-year value. */
export const MAX_DAY_OF_YEAR = 366;

/**
 * A frost band: the tenth, fiftieth and ninetieth percentile day of year on
 * which a frost date falls.
 *
 * Three percentiles rather than one date, because a single mean frost date is a
 * false precision the engine would then reason over as though it were exact.
 * The tenth percentile is the early, cautious end and the ninetieth is the
 * late one, and which end a rule uses depends on whether the action it gates is
 * reversible. Plan section 7.7 point 4.
 */
export const frostDateBandSchema = z.strictObject({
  p10_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
  p50_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
  p90_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
});
export type FrostDateBand = z.infer<typeof frostDateBandSchema>;

/**
 * The precomputed climate reference for one place.
 *
 * Zones and frost bands are a short computation over a temperature series
 * rather than a runtime call, so the whole reference is precomputed into
 * `data/climate` and seeded into Postgres. Plan section 3.2.
 */
export const climateCellSchema = z.strictObject({
  cell_key: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  hardiness_zone: z.string().min(1),
  /**
   * Where the zone came from. An official map beats a derived value wherever
   * one exists: a reanalysis grid cannot see an urban heat island and runs
   * about half a zone cold, which is fine for a suitability warning and not
   * fine as the headline number.
   */
  zone_source: zoneSourceSchema,
  /** The derived zone, kept alongside an official one so the two can be compared. */
  derived_hardiness_zone: z.string().min(1).optional(),
  mean_annual_extreme_min_c: z.number(),
  last_spring_frost: frostDateBandSchema,
  first_autumn_frost: frostDateBandSchema,
  growing_season_days: z.number().int().positive(),
  /**
   * The day of year on which soil at the reference depth first reaches 10 C in
   * a median year. The gate a warm-soil crop such as bush bean waits for, and
   * the reason a sowing window is anchored to soil temperature as well as to
   * frost.
   */
  soil_temp_10c_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable(),
  /** How the numbers above were produced, in one sentence a person can check. */
  source_note: z.string().min(1),
  computed_at: z.string().min(1),
});
export type ClimateCell = z.infer<typeof climateCellSchema>;
