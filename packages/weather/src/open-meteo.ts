import {
  calendarDaySchema,
  clampToUnitInterval,
  fractionOfPercent,
  type Forecast,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  RECENT_RAIN_DAYS,
  type RecentRainDay,
  forecastSchema,
  type TemperatureSource,
  type UnitInterval,
} from '@trellis/domain';
import {
  DAYLIGHT_VARIABLE,
  EVAPOTRANSPIRATION_VARIABLE,
  PRECIPITATION_PROBABILITY_VARIABLE,
  PRECIPITATION_VARIABLE,
  readOpenMeteo,
  SOIL_TEMPERATURE_VARIABLE,
  SUNSHINE_VARIABLE,
  TEMPERATURE_MAX_VARIABLE,
  TEMPERATURE_MIN_VARIABLE,
  WIND_VARIABLE,
} from '@trellis/open-meteo';
import { z } from 'zod';

import { MULTI_MODEL_MEMBERS, type FrostProbabilityProvider } from './frost.js';

const EVEN_SPLIT = 2;

const MEMBER_VARIABLES = [TEMPERATURE_MIN_VARIABLE, TEMPERATURE_MAX_VARIABLE] as const;

export const WIND_SPEED_UNIT_PARAMETER = 'wind_speed_unit';

/** Open-Meteo defaults to kilometres per hour, and the request names the unit so a stored figure cannot change meaning. */
export const WIND_SPEED_UNIT = 'kmh';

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
  time: z.array(calendarDaySchema),
  [TEMPERATURE_MIN_VARIABLE]: z.array(z.number().nullable()),
  [TEMPERATURE_MAX_VARIABLE]: z.array(z.number().nullable()),
  [PRECIPITATION_VARIABLE]: z.array(z.number().nullable()),
  [PRECIPITATION_PROBABILITY_VARIABLE]: z.array(z.number().nullable()).optional(),
  [SUNSHINE_VARIABLE]: z.array(z.number().nullable()).optional(),
  [DAYLIGHT_VARIABLE]: z.array(z.number().nullable()).optional(),
  [WIND_VARIABLE]: z.array(z.number().nullable()).optional(),
  [EVAPOTRANSPIRATION_VARIABLE]: z.array(z.number().nullable()).optional(),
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
  // Open-Meteo's forecast endpoint serves up to 16 days, so the horizon is truncated at the source. https://open-meteo.com/en/docs
  url.searchParams.set('forecast_days', String(FORECAST_HORIZON_DAYS));
  // Open-Meteo's forecast endpoint takes up to 92 past days at no charge, and they come first in every series. https://open-meteo.com/en/docs
  url.searchParams.set('past_days', String(RECENT_RAIN_DAYS));
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if (request.apiKey !== undefined) url.searchParams.set('apikey', request.apiKey);
  return url;
}

interface CompleteReading {
  readonly minimum: number;
  readonly maximum: number;
  readonly precipitation: number;
}

function completeReadingAt(
  aggregate: z.infer<typeof forecastResponseSchema>,
  index: number,
): CompleteReading | null {
  const minimum = aggregate.daily[TEMPERATURE_MIN_VARIABLE][index] ?? null;
  const maximum = aggregate.daily[TEMPERATURE_MAX_VARIABLE][index] ?? null;
  const precipitation = aggregate.daily[PRECIPITATION_VARIABLE][index] ?? null;
  if (minimum === null || maximum === null || precipitation === null) return null;
  return { minimum, maximum, precipitation };
}

function optionalReadingAt(
  series: readonly (number | null)[] | undefined,
  index: number,
): number | null {
  return series?.[index] ?? null;
}

export function sunshineFraction(
  sunshineSeconds: number | null,
  daylightSeconds: number | null,
): UnitInterval | null {
  if (sunshineSeconds === null || daylightSeconds === null) return null;
  if (daylightSeconds <= 0) return null;
  return clampToUnitInterval(sunshineSeconds / daylightSeconds);
}

function memberReadingsAt(
  members: z.infer<typeof memberResponseSchema>,
  variable: string,
  index: number,
): number[] {
  return MULTI_MODEL_MEMBERS.map((model) => {
    const series = members.daily[`${variable}_${model}`];
    const value = Array.isArray(series) ? series[index] : undefined;
    return typeof value === 'number' ? value : null;
  }).filter((value): value is number => value !== null);
}

export function median(values: readonly number[]): number | null {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / EVEN_SPLIT);
  const upper = sorted[middle];
  if (upper === undefined) return null;
  const lower = sorted[sorted.length % EVEN_SPLIT === 1 ? middle : middle - 1] ?? upper;
  return (lower + upper) / EVEN_SPLIT;
}

function completeAggregateDays(aggregate: z.infer<typeof forecastResponseSchema>): number {
  return aggregate.daily.time.filter((_, index) => completeReadingAt(aggregate, index) !== null)
    .length;
}

/** Open-Meteo answers short at the edge of its own horizon, so no complete day at all is not a failure here. */
export function refuseWhatTheMappingLost(cellKey: string, mapped: number, complete: number): void {
  if (complete === 0 || mapped === complete) return;
  throw new Error(
    `Open-Meteo answered with a forecast for ${cellKey} carrying ${String(complete)} complete days and only ${String(mapped)} of them survived the mapping. Every complete day is meant to survive it, so planning a season against what is left would leave a gardener holding a plan built on days this code dropped without saying so.`,
  );
}

interface StatedTemperature {
  readonly celsius: number;
  readonly source: TemperatureSource;
}

/** Open-Meteo's aggregate is `best_match`, which picks a different national model per location, so it is the last resort. */
function statedTemperature(
  memberReadings: readonly number[],
  aggregateReading: number,
): StatedTemperature {
  const middle = median(memberReadings);
  if (middle === null) return { celsius: aggregateReading, source: 'aggregate' };
  return { celsius: middle, source: 'multi_model_median' };
}

export function toForecastDays(
  aggregate: z.infer<typeof forecastResponseSchema>,
  members: z.infer<typeof memberResponseSchema>,
  provider: FrostProbabilityProvider,
): ForecastDay[] {
  const daily = aggregate.daily;
  const days: ForecastDay[] = [];

  daily.time.forEach((date, index) => {
    const reading = completeReadingAt(aggregate, index);
    if (reading === null) return;
    const { minimum, maximum, precipitation } = reading;

    const memberMinima = memberReadingsAt(members, MEMBER_VARIABLES[0], index);
    const frost = provider.compute(memberMinima);
    const statedMinimum = statedTemperature(memberMinima, minimum);
    const statedMaximum = statedTemperature(
      memberReadingsAt(members, MEMBER_VARIABLES[1], index),
      maximum,
    );
    const rainProbability = optionalReadingAt(daily[PRECIPITATION_PROBABILITY_VARIABLE], index);
    days.push({
      date,
      temperature_min_c: statedMinimum.celsius,
      temperature_max_c: statedMaximum.celsius,
      precipitation_mm: precipitation,
      precipitation_probability:
        rainProbability === null ? null : clampToUnitInterval(fractionOfPercent(rainProbability)),
      soil_temperature_c: optionalReadingAt(daily[SOIL_TEMPERATURE_VARIABLE], index),
      sunshine_fraction: sunshineFraction(
        optionalReadingAt(daily[SUNSHINE_VARIABLE], index),
        optionalReadingAt(daily[DAYLIGHT_VARIABLE], index),
      ),
      wind_speed_max_kmh: optionalReadingAt(daily[WIND_VARIABLE], index),
      reference_evapotranspiration_mm: optionalReadingAt(daily[EVAPOTRANSPIRATION_VARIABLE], index),
      temperature_min_source: statedMinimum.source,
      temperature_max_source: statedMaximum.source,
      ...(frost === null
        ? {
            frost_probability: null,
            frost_band: null,
            frost_probability_resolution: provider.resolution,
            frost_member_count: 0,
          }
        : {
            frost_probability: frost.probability,
            frost_band: frost.band,
            frost_probability_resolution: frost.resolution,
            frost_member_count: frost.memberCount,
          }),
    });
  });

  return days;
}

function recentRainOf(
  aggregate: z.infer<typeof forecastResponseSchema>,
  pastDays: number,
): RecentRainDay[] {
  const { time, [PRECIPITATION_VARIABLE]: precipitation } = aggregate.daily;
  return time.slice(0, pastDays).flatMap((date, index) => {
    const millimetres = precipitation[index] ?? null;
    return millimetres === null ? [] : [{ date, precipitation_mm: millimetres }];
  });
}

function dailySlice<T extends { daily: Record<string, unknown> }>(
  response: T,
  from: number,
  to?: number,
): T {
  const daily = Object.fromEntries(
    Object.entries(response.daily).map(([key, series]) => [
      key,
      Array.isArray(series) ? series.slice(from, to) : series,
    ]),
  );
  return { ...response, daily };
}

export interface ForecastWithPastDays {
  readonly forecast: Forecast;
  readonly pastDays: readonly ForecastDay[];
}

export async function fetchForecast(request: ForecastRequest, issuedAt: Date): Promise<Forecast> {
  return (await fetchForecastWithPastDays(request, issuedAt)).forecast;
}

export async function fetchForecastWithPastDays(
  request: ForecastRequest,
  issuedAt: Date,
): Promise<ForecastWithPastDays> {
  const aggregateUrl = buildUrl(request, '/v1/forecast', {
    daily: [
      TEMPERATURE_MIN_VARIABLE,
      TEMPERATURE_MAX_VARIABLE,
      PRECIPITATION_VARIABLE,
      PRECIPITATION_PROBABILITY_VARIABLE,
      SUNSHINE_VARIABLE,
      DAYLIGHT_VARIABLE,
      WIND_VARIABLE,
      EVAPOTRANSPIRATION_VARIABLE,
      SOIL_TEMPERATURE_VARIABLE,
    ].join(','),
    [WIND_SPEED_UNIT_PARAMETER]: WIND_SPEED_UNIT,
  });
  const memberUrl = buildUrl(request, '/v1/forecast', {
    daily: MEMBER_VARIABLES.join(','),
    models: MULTI_MODEL_MEMBERS.join(','),
  });

  const [aggregateRaw, memberRaw] = await Promise.all([
    readOpenMeteo(aggregateUrl, request.timeoutMs),
    readOpenMeteo(memberUrl, request.timeoutMs),
  ]);

  const withPast = forecastResponseSchema.parse(aggregateRaw);
  const membersWithPast = memberResponseSchema.parse(memberRaw);
  const aggregate = dailySlice(withPast, RECENT_RAIN_DAYS);
  const members = dailySlice(membersWithPast, RECENT_RAIN_DAYS);
  const days = toForecastDays(aggregate, members, request.provider);
  const pastDays = toForecastDays(
    dailySlice(withPast, 0, RECENT_RAIN_DAYS),
    dailySlice(membersWithPast, 0, RECENT_RAIN_DAYS),
    request.provider,
  );

  refuseWhatTheMappingLost(request.cellKey, days.length, completeAggregateDays(aggregate));

  const forecast = forecastSchema.parse({
    cell_key: request.cellKey,
    latitude: aggregate.latitude,
    longitude: aggregate.longitude,
    timezone: aggregate.timezone,
    issued_at: issuedAt.toISOString(),
    provenance:
      `Open-Meteo forecast endpoint, ${String(FORECAST_HORIZON_DAYS)} days, daily temperature the ` +
      `median of and frost probability from ${String(MULTI_MODEL_MEMBERS.length)} national models ` +
      `(${MULTI_MODEL_MEMBERS.join(', ')}), retrieved ${issuedAt.toISOString()}.`,
    days: days.slice(0, FORECAST_HORIZON_DAYS),
    recent_rain: recentRainOf(withPast, RECENT_RAIN_DAYS),
  });
  return { forecast, pastDays };
}
