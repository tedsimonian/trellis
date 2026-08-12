import {
  FORECAST_HORIZON_DAYS,
  forecastSchema,
  type Forecast,
  type ForecastDay,
} from '@trellis/domain';
import { z } from 'zod';

import { MULTI_MODEL_MEMBERS, type FrostProbabilityProvider } from './frost.js';

/**
 * The soil temperature band that contains the reference depth.
 *
 * The forecast endpoint publishes fixed bands. 0 to 7 cm is the one that
 * contains the 6 cm reference depth the sowing rules use, so it is read
 * directly rather than interpolated between two bands.
 */
const SOIL_TEMPERATURE_VARIABLE = 'soil_temperature_0_to_7cm_mean';

/** Probability of precipitation arrives as a percentage and the domain wants a fraction. */
const PERCENT_TO_FRACTION = 100;

/**
 * The two daily variables the sunshine share is computed from.
 *
 * Open-Meteo publishes both as a duration in seconds on the forecast and the
 * archive alike, so one derivation serves the live path and the replayed one.
 */
const SUNSHINE_VARIABLES = 'sunshine_duration,daylight_duration';

/** What one forecast request needs to know. */
export interface ForecastRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly cellKey: string;
  readonly timeoutMs: number;
  readonly provider: FrostProbabilityProvider;
  /** Present only on a paid plan, and never required on the free tier. */
  readonly apiKey?: string | undefined;
}

const dailySchema = z.object({
  time: z.array(z.string()),
  temperature_2m_min: z.array(z.number().nullable()),
  temperature_2m_max: z.array(z.number().nullable()),
  precipitation_sum: z.array(z.number().nullable()),
  precipitation_probability_max: z.array(z.number().nullable()).optional(),
  sunshine_duration: z.array(z.number().nullable()).optional(),
  daylight_duration: z.array(z.number().nullable()).optional(),
  [SOIL_TEMPERATURE_VARIABLE]: z.array(z.number().nullable()).optional(),
});

const forecastResponseSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  daily: dailySchema,
});

/** One per-model minimum series, keyed by the suffix Open-Meteo appends. */
const memberResponseSchema = z.object({
  daily: z.record(z.string(), z.union([z.array(z.string()), z.array(z.number().nullable())])),
});

function buildUrl(request: ForecastRequest, path: string, params: Record<string, string>): URL {
  const url = new URL(path, request.host);
  url.searchParams.set('latitude', String(request.latitude));
  url.searchParams.set('longitude', String(request.longitude));
  url.searchParams.set('timezone', request.timezone);
  // Hard truncation at the source, so no caller downstream can reason over a
  // day past the horizon. A sixteen day series is not sixteen days of
  // information: past about day seven the ensemble spread stops growing, which
  // means the model has converged on climatology.
  url.searchParams.set('forecast_days', String(FORECAST_HORIZON_DAYS));
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if (request.apiKey !== undefined) url.searchParams.set('apikey', request.apiKey);
  return url;
}

async function getJson(url: URL, timeoutMs: number): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error(`Open-Meteo returned ${String(response.status)} for ${url.pathname}.`);
  }
  return response.json();
}

/** The three readings a day row cannot be built without. */
interface CompleteReading {
  readonly minimum: number;
  readonly maximum: number;
  readonly precipitation: number;
}

/**
 * Reads one day's three required temperatures and rainfall.
 *
 * A day the API could not give a complete reading for is dropped, never
 * completed from a neighbouring day. A guessed number reads exactly like a
 * measured one once it is in a task.
 *
 * @returns The three readings, or null when any one of them is missing.
 */
function completeReadingAt(
  aggregate: z.infer<typeof forecastResponseSchema>,
  index: number,
): CompleteReading | null {
  // Coalesced to null so a missing index and a null reading are one case,
  // which keeps the guard below a strict equality check.
  const minimum = aggregate.daily.temperature_2m_min[index] ?? null;
  const maximum = aggregate.daily.temperature_2m_max[index] ?? null;
  const precipitation = aggregate.daily.precipitation_sum[index] ?? null;
  if (minimum === null || maximum === null || precipitation === null) return null;
  return { minimum, maximum, precipitation };
}

/**
 * The share of a day's daylight that carried direct sun, or null.
 *
 * Null rather than zero wherever the answer cannot be computed, because a day
 * with no sunshine and a day the source said nothing about are different facts
 * and the ventilation rule treats them differently: the first is a reason to
 * stay quiet and the second is a reason to hold and say why.
 *
 * @param sunshineSeconds - Seconds of direct sun, or null.
 * @param daylightSeconds - Seconds between sunrise and sunset, or null.
 * @returns The share, clamped to 1 so a rounding artefact cannot leave the range.
 */
export function sunshineFraction(
  sunshineSeconds: number | null,
  daylightSeconds: number | null,
): number | null {
  if (sunshineSeconds === null || daylightSeconds === null) return null;
  if (daylightSeconds <= 0) return null;
  return Math.min(1, sunshineSeconds / daylightSeconds);
}

/** One day's minimum temperature from every model that reported one. */
function memberMinimaAt(members: z.infer<typeof memberResponseSchema>, index: number): number[] {
  return MULTI_MODEL_MEMBERS.map((model) => {
    const series = members.daily[`temperature_2m_min_${model}`];
    const value = Array.isArray(series) ? series[index] : undefined;
    return typeof value === 'number' ? value : null;
  }).filter((value): value is number => value !== null);
}

/**
 * Turns two Open-Meteo responses into the day rows the engine reads.
 *
 * Split out of the fetch so it can be tested against a recorded response: the
 * mapping is where the frost probability is computed and where a partial
 * response has to be dropped rather than filled in, and neither is worth
 * proving only against a live API.
 *
 * @param aggregate - The multi-model aggregate response.
 * @param members - The per-model minimum temperature response.
 * @param provider - The frost probability provider in force.
 * @returns One row per day the aggregate response gave complete data for.
 */
export function toForecastDays(
  aggregate: z.infer<typeof forecastResponseSchema>,
  members: z.infer<typeof memberResponseSchema>,
  provider: FrostProbabilityProvider,
): ForecastDay[] {
  const soil = aggregate.daily[SOIL_TEMPERATURE_VARIABLE] ?? [];
  const probabilityOfRain = aggregate.daily.precipitation_probability_max ?? [];
  const sunshine = aggregate.daily.sunshine_duration ?? [];
  const daylight = aggregate.daily.daylight_duration ?? [];
  const days: ForecastDay[] = [];

  aggregate.daily.time.forEach((date, index) => {
    const reading = completeReadingAt(aggregate, index);
    if (reading === null) return;
    const { minimum, maximum, precipitation } = reading;

    const frost = provider.compute(memberMinimaAt(members, index));
    const rainProbability = probabilityOfRain[index] ?? null;
    days.push({
      date,
      temperature_min_c: minimum,
      temperature_max_c: maximum,
      precipitation_mm: precipitation,
      precipitation_probability:
        rainProbability === null ? null : rainProbability / PERCENT_TO_FRACTION,
      soil_temperature_c: soil[index] ?? null,
      sunshine_fraction: sunshineFraction(sunshine[index] ?? null, daylight[index] ?? null),
      frost_probability: frost.probability,
      frost_band: frost.band,
      frost_probability_resolution: frost.resolution,
      frost_member_count: frost.memberCount,
    });
  });

  return days;
}

/**
 * Fetches a seven day forecast with a frost probability on every day.
 *
 * Two requests: the aggregate series, and one multi-model request that returns
 * a separate minimum temperature series per national model. The second is what
 * turns a deterministic minimum into a probability, which is the difference
 * between a warning and silence when a forecast reads 0.7 C and a third of the
 * models are below freezing.
 *
 * @param request - Host, coordinate, timeout and the frost provider to use.
 * @param issuedAt - When the forecast was retrieved, injected rather than read.
 * @returns The forecast, truncated to the trustworthy horizon.
 * @throws {Error} On a transport failure, a timeout, or a response the schema rejects.
 */
export async function fetchForecast(request: ForecastRequest, issuedAt: Date): Promise<Forecast> {
  const aggregateUrl = buildUrl(request, '/v1/forecast', {
    daily: `temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max,${SUNSHINE_VARIABLES},${SOIL_TEMPERATURE_VARIABLE}`,
  });
  const memberUrl = buildUrl(request, '/v1/forecast', {
    daily: 'temperature_2m_min',
    models: MULTI_MODEL_MEMBERS.join(','),
  });

  const [aggregateRaw, memberRaw] = await Promise.all([
    getJson(aggregateUrl, request.timeoutMs),
    getJson(memberUrl, request.timeoutMs),
  ]);

  const aggregate = forecastResponseSchema.parse(aggregateRaw);
  const members = memberResponseSchema.parse(memberRaw);
  const days = toForecastDays(aggregate, members, request.provider);

  return forecastSchema.parse({
    cell_key: request.cellKey,
    latitude: aggregate.latitude,
    longitude: aggregate.longitude,
    timezone: aggregate.timezone,
    issued_at: issuedAt.toISOString(),
    provenance:
      `Open-Meteo forecast endpoint, ${String(FORECAST_HORIZON_DAYS)} days, frost probability from ` +
      `${String(MULTI_MODEL_MEMBERS.length)} national models (${MULTI_MODEL_MEMBERS.join(', ')}), ` +
      `retrieved ${issuedAt.toISOString()}.`,
    days: days.slice(0, FORECAST_HORIZON_DAYS),
  });
}
