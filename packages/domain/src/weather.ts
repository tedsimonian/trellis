import { z } from 'zod';

import {
  frostBandSchema,
  frostProbabilityResolutionSchema,
  temperatureSourceSchema,
} from './generated/enums.js';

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
  /**
   * The day's strongest sustained wind at ten metres, in kilometres per hour.
   *
   * The maximum rather than the mean, because the claim a gardener acts on is
   * that the air never got worse than this: a mean of nine hides an afternoon
   * of thirty, and it is the afternoon that lifts a fleece, flattens a seedling
   * and carries a fine seed off the bed. Sustained rather than gust, because a
   * gust is a reading of seconds and the reanalysis archive does not publish
   * one at all, so a gust figure would exist on the forecast and be absent from
   * every recording.
   *
   * Kilometres per hour because that is the unit Open-Meteo answers in and the
   * request asks for by name, so the stored figure is the source's own number
   * rather than one this repository converted. Display converts, storage does
   * not; see `packages/domain/src/units.ts`.
   *
   * Null on a recording made before this field existed, and on any source that
   * does not publish wind. ERA5-Land is one of those, so a replayed day takes
   * its wind from ERA5 through the archive mapper's own first-model fallback.
   */
  wind_speed_max_kmh: z.number().min(0).nullable().default(null),
  /**
   * Reference evapotranspiration for the day, in millimetres.
   *
   * The FAO-56 figure: the depth of water a short grass reference surface would
   * lose in that day, computed by the source from radiation, temperature,
   * humidity and wind together. It is the drying half of the water the garden
   * sees, in the same unit as `precipitation_mm`, so the two can be read against
   * each other rather than across units.
   *
   * Evaporation rather than humidity, and the choice is not a preference.
   * Relative humidity is a ratio against what the air could hold at that
   * temperature, so it climbs on every cold clear night by arithmetic rather
   * than by anything a gardener would notice, and a daily mean of it is
   * dominated by that nocturnal maximum. Reference evapotranspiration is a
   * quantity of water rather than a ratio, it already carries the humidity term
   * inside it along with wind and sun, and it says the thing a gardener means:
   * whether the day took the wet away.
   *
   * Read from the source rather than computed here. Deriving Penman-Monteith
   * from a daily aggregate would be synthesising a measurement the source
   * already publishes properly from hourly data.
   *
   * Null on a recording made before this field existed, and on any source that
   * does not publish it. ERA5-Land is again one of those.
   */
  reference_evapotranspiration_mm: z.number().min(0).nullable().default(null),
  /**
   * Where the day's stated minimum came from.
   *
   * The live path states the median of the national models that answered, and
   * falls back to Open-Meteo's own `best_match` aggregate only where none of
   * them answered. Those are different numbers: `best_match` picks a different
   * national model per location and was measured 6 C under the other four at
   * Seoul on 14 August 2026, which is why the median is the reading and the
   * aggregate is the last resort. A row that does not say which one it holds is
   * a row a later reader has to guess about, so it says.
   *
   * One source per stated temperature, because the two fall back on their own
   * and the minimum is the figure the frost warning turns on. A single label
   * over both would let a maximum that fell back mark a minimum that is a
   * genuine median, and a reader checking whether to trust the frost figure
   * would be reading the wrong temperature's provenance.
   *
   * The live forecast path can no longer state an aggregate minimum at all: a
   * day no national model gave a minimum for is dropped rather than stored. The
   * label stays a label rather than a constant because the archive path states
   * a third answer and a recording may predate the field.
   *
   * Null on a recording made before this field existed, which is an absence and
   * not a claim that the figure is a median.
   */
  temperature_min_source: temperatureSourceSchema.nullable().default(null),
  /**
   * Where the day's stated maximum came from.
   *
   * The same rule as the minimum above, read on the other temperature. This one
   * really can be the aggregate on the live path, because a day the models gave
   * a minimum for but no maximum for is kept: the frost figure it was kept for
   * is intact, and the maximum says where it came from instead of pretending.
   *
   * Null on a recording made before this field existed, which is an absence and
   * not a claim that the figure is a median.
   */
  temperature_max_source: temperatureSourceSchema.nullable().default(null),
  /**
   * Share of ensemble members or models below the frost threshold, 0 to 1.
   *
   * Always counted over at least one member that really answered. A day no
   * member answered for carries no share at all and is dropped at the edge
   * rather than stored, because a probability of nought here would say every
   * model agreed there is no frost when in fact none of them spoke.
   */
  frost_probability: z.number().min(0).max(1),
  /** The band that probability falls in, derived in exactly one place. */
  frost_band: frostBandSchema,
  /** How the probability was computed, which is what selects the band thresholds. */
  frost_probability_resolution: frostProbabilityResolutionSchema,
  /**
   * How many members or models produced the probability.
   *
   * Positive because it is a count of members that answered, and a row whose
   * count is nought cannot exist: the edge drops that day instead of writing
   * one. Nothing may raise a count to reach this floor; the floor is what
   * says the day was really forecast by somebody.
   */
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
