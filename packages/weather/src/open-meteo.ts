import {
  type CalendarDay,
  calendarDaySchema,
  clampToUnitInterval,
  fractionOfPercent,
  type Forecast,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  type FrostAnsweredDay,
  type NightAhead,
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

import {
  MULTI_MODEL_MEMBERS,
  type FrostProbability,
  type FrostProbabilityProvider,
} from './frost.js';
import {
  EPOCH_TIME_FORMAT,
  HOURLY_TEMPERATURE_VARIABLE,
  hourlySchema,
  nightsByEvening,
} from './nights.js';

const EVEN_SPLIT = 2;

const DAYS_THAT_CLOSE_THE_LAST_NIGHT = 1;

const FORECAST_PATH = '/v1/forecast';

const AGGREGATE_VARIABLES = [
  TEMPERATURE_MIN_VARIABLE,
  TEMPERATURE_MAX_VARIABLE,
  PRECIPITATION_VARIABLE,
  PRECIPITATION_PROBABILITY_VARIABLE,
  SUNSHINE_VARIABLE,
  DAYLIGHT_VARIABLE,
  WIND_VARIABLE,
  EVAPOTRANSPIRATION_VARIABLE,
  SOIL_TEMPERATURE_VARIABLE,
] as const;

const MEMBER_VARIABLES = [TEMPERATURE_MIN_VARIABLE, TEMPERATURE_MAX_VARIABLE] as const;

export const WIND_SPEED_UNIT_PARAMETER = 'wind_speed_unit';

export const WIND_SPEED_UNIT = 'kmh';

export interface ForecastRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly cellKey: string;
  readonly timeoutMs: number;
  readonly provider: FrostProbabilityProvider;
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

const memberResponseSchema = z.object({
  daily: z.record(z.string(), z.union([z.array(z.string()), z.array(z.number().nullable())])),
  hourly: hourlySchema.optional().catch(undefined),
});

export type AggregateResponse = z.infer<typeof forecastResponseSchema>;

export type MemberResponse = z.infer<typeof memberResponseSchema>;

interface ForecastResponses {
  readonly aggregate: AggregateResponse;
  readonly members: MemberResponse;
}

interface DailySource extends ForecastResponses {
  readonly provider: FrostProbabilityProvider;
  readonly nights: ReadonlyMap<CalendarDay, NightAhead>;
}

/**
 * Builds a forecast URL for the days ahead and the days just past. Open-Meteo serves at most 16
 * days ahead and 92 past days at no charge: https://open-meteo.com/en/docs
 */
function buildUrl(request: ForecastRequest, params: Record<string, string>): URL {
  const url = new URL(FORECAST_PATH, request.host);
  url.searchParams.set('latitude', String(request.latitude));
  url.searchParams.set('longitude', String(request.longitude));
  url.searchParams.set('timezone', request.timezone);
  url.searchParams.set('forecast_days', String(FORECAST_HORIZON_DAYS));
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

function completeReadingAt(aggregate: AggregateResponse, index: number): CompleteReading | null {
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

function memberReadingsAt(members: MemberResponse, variable: string, index: number): number[] {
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

function completeAggregateDays(aggregate: AggregateResponse): number {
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

type FrostFieldName =
  'frost_probability' | 'frost_band' | 'frost_probability_resolution' | 'frost_member_count';

type FrostFields =
  | Pick<FrostAnsweredDay, FrostFieldName>
  | Pick<Exclude<ForecastDay, FrostAnsweredDay>, FrostFieldName>;

function frostFields(
  frost: FrostProbability | null,
  provider: FrostProbabilityProvider,
): FrostFields {
  if (frost === null) {
    return {
      frost_probability: null,
      frost_band: null,
      frost_probability_resolution: provider.resolution,
      frost_member_count: 0,
    };
  }
  return {
    frost_probability: frost.probability,
    frost_band: frost.band,
    frost_probability_resolution: frost.resolution,
    frost_member_count: frost.memberCount,
  };
}

function rainProbabilityAt(daily: AggregateResponse['daily'], index: number): UnitInterval | null {
  const percent = optionalReadingAt(daily[PRECIPITATION_PROBABILITY_VARIABLE], index);
  return percent === null ? null : clampToUnitInterval(fractionOfPercent(percent));
}

function forecastDayAt(source: DailySource, date: CalendarDay, index: number): ForecastDay | null {
  const reading = completeReadingAt(source.aggregate, index);
  if (reading === null) return null;
  const daily = source.aggregate.daily;
  const memberMinima = memberReadingsAt(source.members, TEMPERATURE_MIN_VARIABLE, index);
  const memberMaxima = memberReadingsAt(source.members, TEMPERATURE_MAX_VARIABLE, index);
  const statedMinimum = statedTemperature(memberMinima, reading.minimum);
  const statedMaximum = statedTemperature(memberMaxima, reading.maximum);
  const night = source.nights.get(date);
  return {
    date,
    temperature_min_c: statedMinimum.celsius,
    temperature_max_c: statedMaximum.celsius,
    precipitation_mm: reading.precipitation,
    precipitation_probability: rainProbabilityAt(daily, index),
    soil_temperature_c: optionalReadingAt(daily[SOIL_TEMPERATURE_VARIABLE], index),
    sunshine_fraction: sunshineFraction(
      optionalReadingAt(daily[SUNSHINE_VARIABLE], index),
      optionalReadingAt(daily[DAYLIGHT_VARIABLE], index),
    ),
    wind_speed_max_kmh: optionalReadingAt(daily[WIND_VARIABLE], index),
    reference_evapotranspiration_mm: optionalReadingAt(daily[EVAPOTRANSPIRATION_VARIABLE], index),
    temperature_min_source: statedMinimum.source,
    temperature_max_source: statedMaximum.source,
    ...frostFields(source.provider.compute(memberMinima), source.provider),
    ...(night === undefined ? {} : { night_ahead: night }),
  };
}

/** Reads the nights, or none when no hourly temperature came, because the daily low names the wrong night. */
function nightsOf(
  { aggregate, members }: ForecastResponses,
  provider: FrostProbabilityProvider,
): ReadonlyMap<CalendarDay, NightAhead> {
  if (members.hourly === undefined) return new Map();
  return nightsByEvening({
    hourly: members.hourly,
    timezone: aggregate.timezone,
    models: MULTI_MODEL_MEMBERS,
    toLow: median,
    provider,
  });
}

export function toForecastDays(
  aggregate: AggregateResponse,
  members: MemberResponse,
  provider: FrostProbabilityProvider,
): ForecastDay[] {
  const nights = nightsOf({ aggregate, members }, provider);
  const source: DailySource = { aggregate, members, provider, nights };
  return aggregate.daily.time.flatMap((date, index) => {
    const day = forecastDayAt(source, date, index);
    return day === null ? [] : [day];
  });
}

function recentRainOf(aggregate: AggregateResponse, pastDays: number): RecentRainDay[] {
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

async function readResponses(request: ForecastRequest): Promise<ForecastResponses> {
  const aggregateUrl = buildUrl(request, {
    daily: AGGREGATE_VARIABLES.join(','),
    [WIND_SPEED_UNIT_PARAMETER]: WIND_SPEED_UNIT,
  });
  const memberUrl = buildUrl(request, {
    daily: MEMBER_VARIABLES.join(','),
    hourly: HOURLY_TEMPERATURE_VARIABLE,
    models: MULTI_MODEL_MEMBERS.join(','),
    forecast_days: String(FORECAST_HORIZON_DAYS + DAYS_THAT_CLOSE_THE_LAST_NIGHT),
    ...EPOCH_TIME_FORMAT,
  });
  const [aggregateRaw, memberRaw] = await Promise.all([
    readOpenMeteo(aggregateUrl, request.timeoutMs),
    readOpenMeteo(memberUrl, request.timeoutMs),
  ]);
  return {
    aggregate: forecastResponseSchema.parse(aggregateRaw),
    members: memberResponseSchema.parse(memberRaw),
  };
}

interface SplitAtToday {
  readonly past: ForecastResponses;
  readonly ahead: ForecastResponses;
}

/**
 * Splits every series at today. Open-Meteo puts the days just past first in every series, so the
 * first {@link RECENT_RAIN_DAYS} entries are the past and the rest are today and the days ahead.
 */
function splitAtToday({ aggregate, members }: ForecastResponses): SplitAtToday {
  return {
    past: {
      aggregate: dailySlice(aggregate, 0, RECENT_RAIN_DAYS),
      members: dailySlice(members, 0, RECENT_RAIN_DAYS),
    },
    ahead: {
      aggregate: dailySlice(aggregate, RECENT_RAIN_DAYS),
      members: dailySlice(members, RECENT_RAIN_DAYS),
    },
  };
}

function provenanceOf(issuedAt: Date): string {
  return (
    `Open-Meteo forecast endpoint, ${String(FORECAST_HORIZON_DAYS)} days, daily temperature the ` +
    `median of and frost probability from ${String(MULTI_MODEL_MEMBERS.length)} national models, ` +
    `each night's low from their hourly temperatures ` +
    `(${MULTI_MODEL_MEMBERS.join(', ')}), retrieved ${issuedAt.toISOString()}.`
  );
}

interface ForecastSource {
  readonly cellKey: string;
  readonly aggregateWithPast: AggregateResponse;
  readonly daysAhead: readonly ForecastDay[];
}

function forecastOf(source: ForecastSource, issuedAt: Date): Forecast {
  const { aggregateWithPast } = source;
  return forecastSchema.parse({
    cell_key: source.cellKey,
    latitude: aggregateWithPast.latitude,
    longitude: aggregateWithPast.longitude,
    timezone: aggregateWithPast.timezone,
    issued_at: issuedAt.toISOString(),
    provenance: provenanceOf(issuedAt),
    days: source.daysAhead.slice(0, FORECAST_HORIZON_DAYS),
    recent_rain: recentRainOf(aggregateWithPast, RECENT_RAIN_DAYS),
  });
}

export async function fetchForecastWithPastDays(
  request: ForecastRequest,
  issuedAt: Date,
): Promise<ForecastWithPastDays> {
  const withPast = await readResponses(request);
  const { past, ahead } = splitAtToday(withPast);
  const daysAhead = toForecastDays(ahead.aggregate, ahead.members, request.provider);
  const pastDays = toForecastDays(past.aggregate, past.members, request.provider);

  refuseWhatTheMappingLost(
    request.cellKey,
    daysAhead.length,
    completeAggregateDays(ahead.aggregate),
  );

  const forecast = forecastOf(
    { cellKey: request.cellKey, aggregateWithPast: withPast.aggregate, daysAhead },
    issuedAt,
  );
  return { forecast, pastDays };
}
