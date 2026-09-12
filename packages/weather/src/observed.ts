import {
  FORECAST_HORIZON_DAYS,
  FROST_THRESHOLD_C,
  addDays,
  forecastSchema,
  formatIsoDate,
  parseIsoDate,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { archiveUrl } from '@trellis/climate';
import { readOpenMeteo } from '@trellis/open-meteo';
import { z } from 'zod';

import { frostBandFor } from './frost.js';
import { WIND_SPEED_UNIT, WIND_SPEED_UNIT_PARAMETER, sunshineFraction } from './open-meteo.js';

/** The soil temperature band that contains the reference depth. */
const SOIL_TEMPERATURE_VARIABLE = 'soil_temperature_0_to_7cm_mean';

/**
 * The reanalysis datasets, in the order a value is taken from them.
 *
 * ERA5-Land runs at a finer grid and resolves the surface a garden sits on, so
 * it is preferred for temperature and soil. It publishes no precipitation
 * through this API, so ERA5 supplies that. Both are requested in one call and
 * each variable is taken from the first model that has it, which is a fallback
 * between two measured series and never a substituted constant.
 */
const ARCHIVE_MODELS: readonly string[] = ['era5_land', 'era5'];

/** A reanalysis reports one realisation, so the member count is one. */
const OBSERVED_MEMBER_COUNT = 1;

const archiveSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  daily: z.record(z.string(), z.union([z.array(z.string()), z.array(z.number().nullable())])),
});

/** The strongest sustained ten metre wind of the day, in the unit the request names. */
const WIND_VARIABLE = 'wind_speed_10m_max';

/** FAO-56 reference evapotranspiration for the day, in millimetres. */
const EVAPOTRANSPIRATION_VARIABLE = 'et0_fao_evapotranspiration';

/**
 * The variables read, before the model suffix Open-Meteo appends to each.
 *
 * ERA5-Land publishes no sunshine at all, so both sunshine variables come back
 * null on it and `firstAvailable` takes them from ERA5. That is the fallback
 * doing the job it was written for rather than a special case: two measured
 * series, and the first one that has the value wins.
 *
 * Wind and evapotranspiration are the same story, measured against the live
 * archive on 18 August 2026: ERA5-Land answered null for both on every day
 * asked for and ERA5 answered both, so a replayed day carries its temperature
 * and soil from the finer model and its wind and drying from the coarser one.
 * That is worth knowing before a threshold is read off these numbers, because
 * ERA5 is a 25 km grid and a grid mean is not a garden.
 */
const VARIABLES: readonly string[] = [
  'temperature_2m_min',
  'temperature_2m_max',
  'precipitation_sum',
  'sunshine_duration',
  'daylight_duration',
  WIND_VARIABLE,
  EVAPOTRANSPIRATION_VARIABLE,
  SOIL_TEMPERATURE_VARIABLE,
];

/** The archive's `daily` block: one parallel series per variable and model. */
export type DailyBlock = z.infer<typeof archiveSchema>['daily'];

/**
 * Reads one variable for one day, taking the first model that supplied it.
 *
 * @param daily - The response's daily block.
 * @param variable - The unsuffixed variable name.
 * @param index - The day's index in the series.
 * @returns The value, or null when no model supplied it.
 */
function firstAvailable(daily: DailyBlock, variable: string, index: number): number | null {
  for (const model of ARCHIVE_MODELS) {
    const series = daily[`${variable}_${model}`];
    if (!Array.isArray(series)) continue;
    const value = series[index];
    if (typeof value === 'number') return value;
  }
  return null;
}

/** What an observed-weather request needs to know. */
export interface ObservedRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly cellKey: string;
  readonly timeoutMs: number;
  /** The first day of the real window to read. */
  readonly startDate: string;
  /**
   * How many days to read, counting the start date.
   *
   * Defaults to the forecast horizon, which is what a simulator run standing in
   * for a live forecast wants: the engine reads `forecast.days` as the days
   * ahead of it, so handing it more than a forecast could ever hold would be
   * handing it foresight. A whole-season recording asks for the span instead,
   * and `simulate:season` re-slices it to the horizon on every simulated day.
   */
  readonly days?: number | undefined;
  /**
   * The date the window is replayed as, when it stands in for a season that has
   * not happened yet. The dates in the result are relabelled and the provenance
   * says so in one sentence, so nothing downstream can mistake a recorded April
   * for a forecast April.
   */
  readonly replayAs?: string | undefined;
}

/**
 * Turns the archive's parallel series into forecast-shaped days.
 *
 * Pure, and separate from the fetch, so the mapping that decides what a day
 * says can be tested without a network call. A day the archive could not give a
 * complete reading for is dropped rather than filled in, on the same rule the
 * live path follows: silence is safe, invention is not.
 *
 * @param daily - The archive's `daily` block, one series per variable and model.
 * @param time - The date series, which sets the row count.
 * @param replayStart - The first date to relabel onto, or null to keep the real dates.
 * @returns One row per day the archive answered for, in order.
 */
export function toObservedDays(
  daily: DailyBlock,
  time: readonly unknown[],
  replayStart: Date | null,
): ForecastDay[] {
  const days: ForecastDay[] = [];

  time.forEach((date, index) => {
    if (typeof date !== 'string') return;
    const minimum = firstAvailable(daily, 'temperature_2m_min', index);
    const maximum = firstAvailable(daily, 'temperature_2m_max', index);
    const precipitation = firstAvailable(daily, 'precipitation_sum', index);
    const soilTemperature = firstAvailable(daily, SOIL_TEMPERATURE_VARIABLE, index);
    const sunshine = firstAvailable(daily, 'sunshine_duration', index);
    const daylight = firstAvailable(daily, 'daylight_duration', index);
    if (minimum === null || maximum === null || precipitation === null) return;

    const probability = minimum <= FROST_THRESHOLD_C ? 1 : 0;
    days.push({
      date: replayStart === null ? date : formatIsoDate(addDays(replayStart, index)),
      temperature_min_c: minimum,
      temperature_max_c: maximum,
      precipitation_mm: precipitation,
      precipitation_probability: null,
      soil_temperature_c: soilTemperature,
      sunshine_fraction: sunshineFraction(sunshine, daylight),
      wind_speed_max_kmh: firstAvailable(daily, WIND_VARIABLE, index),
      reference_evapotranspiration_mm: firstAvailable(daily, EVAPOTRANSPIRATION_VARIABLE, index),
      // Both measured rather than forecast, so neither the median of the
      // national models nor the aggregate they are read against comes into
      // either of them. The two are still stated apart, because the field is a
      // property of one temperature and a reader of the minimum may not have to
      // reason about the maximum to trust it.
      temperature_min_source: 'reanalysis',
      temperature_max_source: 'reanalysis',
      frost_probability: probability,
      frost_band: frostBandFor(probability, 'observed'),
      frost_probability_resolution: 'observed',
      frost_member_count: OBSERVED_MEMBER_COUNT,
    });
  });

  return days;
}

/**
 * The sentence that tells a reader the dates were moved and the numbers were not.
 *
 * It goes into the provenance because the provenance is what the simulator
 * prints. A relabelled week that did not say so would be indistinguishable from
 * a forecast, which is the one thing this path must never look like.
 *
 * @param replayAs - The date the window is replayed as, or undefined when it is not.
 * @returns The sentence, or an empty string when nothing was relabelled.
 */
export function replayNoteFor(replayAs: string | undefined): string {
  if (replayAs === undefined) return '';
  return (
    ` Replayed as ${replayAs} onward: the dates are relabelled and the numbers are not, ` +
    'so this is what the weather did, not what it will do.'
  );
}

/**
 * Reads a real past week from the reanalysis archive.
 *
 * This is the honest way to drive a simulator run for a date that has not
 * happened. A forecast for 2027 does not exist and cannot be fetched, and
 * inventing one would be exactly the synthesis the whole project forbids. What
 * does exist is what the weather actually did on the same days of a past year
 * at the same coordinate, and that is what this returns, labelled as such.
 *
 * The read goes through `readOpenMeteo`, so a recording survives a blink the same
 * way onboarding's climate read does. It is the same host and the same free
 * tier, and the walkthrough of 17 August 2026 lost a recording to a two minute
 * outage of it. `timeoutMs` stays the ceiling on one attempt, so the worst case
 * is that ceiling three times over plus the backoff, which is just over a
 * minute at the command line's twenty second default. Nothing upstream of
 * `pnpm weather:record` is waiting on it but the person who typed it.
 *
 * @param request - Host, coordinate, window and optional replay date.
 * @param retrievedAt - When it was read, injected rather than taken from the clock.
 * @returns A forecast-shaped record whose frost resolution is `observed`.
 * @throws {Error} When every attempt blinked, or on a status, a timeout or a rejected shape.
 */
export async function fetchObserved(
  request: ObservedRequest,
  retrievedAt: Date,
): Promise<Forecast> {
  const start = parseIsoDate(request.startDate);
  const end = addDays(start, (request.days ?? FORECAST_HORIZON_DAYS) - 1);

  const url = archiveUrl({
    ...request,
    endDate: formatIsoDate(end),
    daily: VARIABLES,
    models: ARCHIVE_MODELS,
  });
  // Set here rather than inside `archiveUrl`, because the climate derivation is
  // that builder's other caller and it asks for no wind at all. The unit is
  // named rather than left to Open-Meteo's default, so a stored figure cannot
  // change meaning the day the default does.
  url.searchParams.set(WIND_SPEED_UNIT_PARAMETER, WIND_SPEED_UNIT);

  const parsed = archiveSchema.parse(await readOpenMeteo(url, request.timeoutMs));
  const time = parsed.daily['time'];
  if (!Array.isArray(time)) throw new Error('The archive returned no time series.');

  const replayStart = request.replayAs === undefined ? null : parseIsoDate(request.replayAs);
  const days = toObservedDays(parsed.daily, time, replayStart);

  return forecastSchema.parse({
    cell_key: request.cellKey,
    latitude: parsed.latitude,
    longitude: parsed.longitude,
    timezone: parsed.timezone,
    issued_at: retrievedAt.toISOString(),
    provenance:
      `Open-Meteo ${ARCHIVE_MODELS.join(' and ')} reanalysis archive for ${request.startDate} to ${formatIsoDate(end)}, ` +
      `retrieved ${retrievedAt.toISOString()}. Observed, not forecast.${replayNoteFor(request.replayAs)}`,
    days,
  });
}
