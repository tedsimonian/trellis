import { z } from 'zod';

import {
  frostBandSchema,
  frostProbabilityResolutionSchema,
  temperatureSourceSchema,
} from './generated/enums.js';

/**
 * Everything one day states apart from what its night's frost came to.
 *
 * Every field is either measured or computed from measurements. Nothing here is
 * ever synthesised, and a day the source did not supply is absent rather than
 * filled in.
 *
 * Split out from the frost because the frost is the one thing a day can fail to
 * carry. The two halves below extend this, so a field added here reaches both
 * of them and neither can grow a fact the other lacks.
 */
const forecastDayFactsSchema = z.strictObject({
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
   * A live forecast row really can state an aggregate minimum: a day no national
   * model gave a minimum for keeps its place in the series, and this is the
   * field that stops the `best_match` figure it falls back to being read later
   * as a median. That day's frost is written as unanswered rather than as no
   * frost, which is the half below.
   *
   * Null on a recording made before this field existed, which is an absence and
   * not a claim that the figure is a median.
   */
  temperature_min_source: temperatureSourceSchema.nullable().default(null),
  /**
   * Where the day's stated maximum came from.
   *
   * The same rule as the minimum above, read on the other temperature. The two
   * fall back on their own: a day the models gave a maximum for but no minimum
   * for states a median maximum beside an aggregate minimum, and a reader
   * deciding whether to trust the frost figure has to be able to read that
   * figure's own provenance rather than the other one's.
   *
   * Null on a recording made before this field existed, which is an absence and
   * not a claim that the figure is a median.
   */
  temperature_max_source: temperatureSourceSchema.nullable().default(null),
  /**
   * How the probability was computed, which is what selects the band thresholds.
   *
   * On both halves, because it says which path was asked rather than what the
   * answer was: a night every national model was silent for was still a night
   * the free multi-model path went and asked about.
   */
  frost_probability_resolution: frostProbabilityResolutionSchema,
});

/**
 * A day at least one member or model gave a minimum temperature for.
 *
 * The ordinary day. Every figure here is counted over members that really
 * answered, which is what lets a reader tell a confident forecast from a thin
 * one.
 */
export const frostAnsweredDaySchema = forecastDayFactsSchema.extend({
  /** Share of ensemble members or models below the frost threshold, 0 to 1. */
  frost_probability: z.number().min(0).max(1),
  /** The band that probability falls in, derived in exactly one place. */
  frost_band: frostBandSchema,
  /**
   * How many members or models produced the probability.
   *
   * Positive because it is a count of members that answered. Nothing may raise
   * a count to reach this floor; the floor is what says somebody answered, and
   * the half below is what a night nobody answered for is written as instead.
   */
  frost_member_count: z.number().int().positive(),
});
export type FrostAnsweredDay = z.infer<typeof frostAnsweredDaySchema>;

/**
 * A day no member or model gave a minimum temperature for.
 *
 * **The day keeps its place in the series and says that nobody answered.** It
 * is not dropped, because `days` is read positionally in several places and an
 * absent day makes every one of those readings state something no source
 * supplied: a heat run counted across a gap, a rainfall total spoken as a
 * shorter span of days than it was summed over, and a real stored row spliced
 * out of a season for good. It does not carry a probability of nought either,
 * which would say every model agreed the night is safe when in fact none of
 * them spoke, and the frost warning is the one interrupt this product sends.
 *
 * So the absence is the answer, the same way a bed nobody has watched carries
 * no sun figure and `not_sure` is read off that absence rather than off a
 * figure standing in for it. See `apps/app/src/garden/sun.ts`.
 *
 * The count is nought because nought models answered, which is the figure the
 * source supplies. The two temperatures are still stated, off Open-Meteo's own
 * `best_match` aggregate, and `temperature_min_source` is what says so.
 */
export const frostUnansweredDaySchema = forecastDayFactsSchema.extend({
  /** No share to state, because there was nobody to take a share of. */
  frost_probability: z.null(),
  /** No band either: a band is a reading of a probability and there is none. */
  frost_band: z.null(),
  /** Nought, which is how many members answered. */
  frost_member_count: z.literal(0),
});
export type FrostUnansweredDay = z.infer<typeof frostUnansweredDaySchema>;

/**
 * One day of forecast or archive, as the engine sees it.
 *
 * A union rather than three nullable fields, so the three cannot disagree: a
 * row carrying a band and no probability is not a value this type can hold, and
 * a reader that checks one of them has narrowed all three. Reading any of them
 * without asking first does not compile, which is the point.
 */
export const forecastDaySchema = z.union([frostAnsweredDaySchema, frostUnansweredDaySchema]);
export type ForecastDay = z.infer<typeof forecastDaySchema>;

/**
 * Whether any member or model answered for this day's night.
 *
 * The one place that question is asked, so no reader invents a second spelling
 * of it, and a type predicate rather than a boolean so that asking it narrows
 * the day for everything downstream.
 *
 * @param day - The forecast day.
 * @returns True where the day carries a frost probability, its band and a count
 *          of the members behind them.
 */
export function frostWasAnswered(day: ForecastDay): day is FrostAnsweredDay {
  return day.frost_band !== null;
}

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
