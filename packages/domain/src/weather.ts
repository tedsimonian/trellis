import { z } from 'zod';

import { frostBandSchema, frostProbabilityResolutionSchema } from './generated/enums.js';

/**
 * One day of forecast or archive, as the engine sees it.
 *
 * Every field is either measured or computed from measurements. Nothing here is
 * ever synthesised, and a day the source did not supply is absent rather than
 * filled in.
 */
export const forecastDaySchema = z.strictObject({
  /** The calendar date in the location's own timezone. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  temperature_min_c: z.number(),
  temperature_max_c: z.number(),
  precipitation_mm: z.number().min(0),
  /** Probability of precipitation, 0 to 1. Absent where the source does not publish it. */
  precipitation_probability: z.number().min(0).max(1).nullable(),
  /** Soil temperature at the reference depth, in degrees Celsius. */
  soil_temperature_c: z.number().nullable(),
  /**
   * Share of the day's daylight that had direct sun, 0 to 1.
   *
   * The one thing the outdoor forecast can say about whether a closed structure
   * will run away with itself, and the gate on the greenhouse ventilation rule:
   * a warm overcast day does not heat a greenhouse and a cool bright one does.
   * Derived at the edge from the two durations Open-Meteo publishes rather than
   * carried as a pair, because the ratio is the quantity every reader wants and
   * a dimensionless share needs no unit setting to state it.
   *
   * Null on a recording made before this field existed, and on any source that
   * does not publish sunshine. The ventilation rule holds rather than guesses,
   * which is the same answer it gives to every other missing number.
   */
  sunshine_fraction: z.number().min(0).max(1).nullable().default(null),
  /** Share of ensemble members or models below the frost threshold, 0 to 1. */
  frost_probability: z.number().min(0).max(1),
  /** The band that probability falls in, derived in exactly one place. */
  frost_band: frostBandSchema,
  /** How the probability was computed, which is what selects the band thresholds. */
  frost_probability_resolution: frostProbabilityResolutionSchema,
  /** How many members or models produced the probability. */
  frost_member_count: z.number().int().positive(),
});
export type ForecastDay = z.infer<typeof forecastDaySchema>;

/**
 * A forecast for one cell, already truncated to the trustworthy horizon.
 *
 * The truncation happens in the weather client so that no caller can reason
 * over a day beyond it. A sixteen-day series is not sixteen days of
 * information: past about day seven the ensemble spread stops growing, which
 * means the model has converged on climatology and is telling you what a
 * fortnight in that month usually looks like rather than what this one will do.
 */
export const forecastSchema = z.strictObject({
  cell_key: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  /** When this forecast was produced or recorded. */
  issued_at: z.string().min(1),
  /**
   * Where the numbers came from, in a form a person can check. Printed by the
   * simulator, because a replayed day must never look like a live one.
   */
  provenance: z.string().min(1),
  days: z.array(forecastDaySchema),
});
export type Forecast = z.infer<typeof forecastSchema>;

/**
 * Something that actually happened, as opposed to something forecast.
 *
 * A user-confirmed observation overrides the grid value for that space, which
 * is how the product closes the micro-climate gap. It converts the user into a
 * sensor rather than into a data-entry clerk, and it is the direct precedent
 * for the greenhouse thermometer.
 */
export const weatherObservationSchema = z.strictObject({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  precipitation_mm: z.number().min(0),
  temperature_min_c: z.number().nullable(),
  source: z.enum(['grid', 'user_confirmed']),
});
export type WeatherObservation = z.infer<typeof weatherObservationSchema>;
