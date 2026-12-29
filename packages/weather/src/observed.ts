import {
  addDays,
  type CalendarDay,
  type Forecast,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  forecastSchema,
  formatIsoDate,
  FROST_THRESHOLD_C,
  isCalendarDay,
  type NightAhead,
  parseIsoDate,
  positiveInt,
  unitInterval,
} from '@trellis/domain';
import { archiveUrl } from '@trellis/climate';
import {
  DAYLIGHT_VARIABLE,
  EVAPOTRANSPIRATION_VARIABLE,
  PRECIPITATION_VARIABLE,
  readOpenMeteo,
  SOIL_TEMPERATURE_VARIABLE,
  SUNSHINE_VARIABLE,
  TEMPERATURE_MAX_VARIABLE,
  TEMPERATURE_MIN_VARIABLE,
  WIND_VARIABLE,
} from '@trellis/open-meteo';
import { z } from 'zod';

import { type FrostProbabilityProvider, frostBandFor } from './frost.js';
import {
  EPOCH_TIME_FORMAT,
  HOURLY_TEMPERATURE_VARIABLE,
  type HourlyBlock,
  hourlySchema,
  nightsByEvening,
} from './nights.js';
import { WIND_SPEED_UNIT, WIND_SPEED_UNIT_PARAMETER, sunshineFraction } from './open-meteo.js';

const ARCHIVE_MODELS: readonly string[] = ['era5_land', 'era5'];

const OBSERVED_MEMBER_COUNT = positiveInt(1);

const archiveSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  daily: z.record(z.string(), z.union([z.array(z.string()), z.array(z.number().nullable())])),
});

const hourlyArchiveSchema = z.object({ timezone: z.string(), hourly: hourlySchema });

const VARIABLES: readonly string[] = [
  TEMPERATURE_MIN_VARIABLE,
  TEMPERATURE_MAX_VARIABLE,
  PRECIPITATION_VARIABLE,
  SUNSHINE_VARIABLE,
  DAYLIGHT_VARIABLE,
  WIND_VARIABLE,
  EVAPOTRANSPIRATION_VARIABLE,
  SOIL_TEMPERATURE_VARIABLE,
];

export type DailyBlock = z.infer<typeof archiveSchema>['daily'];

function firstAvailable(daily: DailyBlock, variable: string, index: number): number | null {
  for (const model of ARCHIVE_MODELS) {
    const series = daily[`${variable}_${model}`];
    if (!Array.isArray(series)) continue;
    const value = series[index];
    if (typeof value === 'number') return value;
  }
  return null;
}

export interface ObservedRequest {
  readonly host: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly cellKey: string;
  readonly timeoutMs: number;
  readonly startDate: string;
  readonly days?: number | undefined;
  readonly replayAs?: string | undefined;
}

const observedProvider: FrostProbabilityProvider = {
  resolution: 'observed',
  compute(lowsC) {
    if (lowsC.length === 0) return null;
    const probability = unitInterval(lowsC.some((low) => low <= FROST_THRESHOLD_C) ? 1 : 0);
    return {
      probability,
      band: frostBandFor(probability, 'observed'),
      resolution: 'observed',
      memberCount: OBSERVED_MEMBER_COUNT,
    };
  },
};

function modelWithHours(hourly: HourlyBlock): readonly string[] {
  return ARCHIVE_MODELS.filter((model) =>
    hourly[`${HOURLY_TEMPERATURE_VARIABLE}_${model}`]?.some((value) => value !== null),
  ).slice(0, 1);
}

/** Reads the archive's nights, dated by the evening each began, before any replay relabels them. */
export function toObservedNights(
  hourly: HourlyBlock,
  timezone: string,
): ReadonlyMap<string, NightAhead> {
  return nightsByEvening({
    hourly,
    timezone,
    models: modelWithHours(hourly),
    toLow: (lows) => lows[0] ?? null,
    provider: observedProvider,
  });
}

interface ObservedSeries {
  readonly daily: DailyBlock;
  readonly time: readonly unknown[];
  readonly nights: ReadonlyMap<string, NightAhead>;
}

interface ObservedReading {
  readonly minimum: number;
  readonly maximum: number;
  readonly precipitation: number;
}

function observedReadingAt(daily: DailyBlock, index: number): ObservedReading | null {
  const minimum = firstAvailable(daily, TEMPERATURE_MIN_VARIABLE, index);
  const maximum = firstAvailable(daily, TEMPERATURE_MAX_VARIABLE, index);
  const precipitation = firstAvailable(daily, PRECIPITATION_VARIABLE, index);
  if (minimum === null || maximum === null || precipitation === null) return null;
  return { minimum, maximum, precipitation };
}

function observedDayAt(daily: DailyBlock, index: number, date: CalendarDay): ForecastDay | null {
  const reading = observedReadingAt(daily, index);
  if (reading === null) return null;
  const probability = reading.minimum <= FROST_THRESHOLD_C ? unitInterval(1) : unitInterval(0);
  return {
    date,
    temperature_min_c: reading.minimum,
    temperature_max_c: reading.maximum,
    precipitation_mm: reading.precipitation,
    precipitation_probability: null,
    soil_temperature_c: firstAvailable(daily, SOIL_TEMPERATURE_VARIABLE, index),
    sunshine_fraction: sunshineFraction(
      firstAvailable(daily, SUNSHINE_VARIABLE, index),
      firstAvailable(daily, DAYLIGHT_VARIABLE, index),
    ),
    wind_speed_max_kmh: firstAvailable(daily, WIND_VARIABLE, index),
    reference_evapotranspiration_mm: firstAvailable(daily, EVAPOTRANSPIRATION_VARIABLE, index),
    temperature_min_source: 'reanalysis',
    temperature_max_source: 'reanalysis',
    frost_probability: probability,
    frost_band: frostBandFor(probability, 'observed'),
    frost_probability_resolution: 'observed',
    frost_member_count: OBSERVED_MEMBER_COUNT,
  };
}

function withItsNight(day: ForecastDay, night: NightAhead | undefined): ForecastDay {
  return night === undefined ? day : { ...day, night_ahead: night };
}

function toObservedDays(
  { daily, time, nights }: ObservedSeries,
  replayStart: Date | null,
): ForecastDay[] {
  const toldAs = (date: CalendarDay, index: number): CalendarDay =>
    replayStart === null ? date : formatIsoDate(addDays(replayStart, index));
  return time.flatMap((date, index) => {
    if (typeof date !== 'string' || !isCalendarDay(date)) return [];
    const day = observedDayAt(daily, index, toldAs(date, index));
    return day === null ? [] : [withItsNight(day, nights.get(date))];
  });
}

export function replayNoteFor(replayAs: string | undefined): string {
  if (replayAs === undefined) return '';
  return (
    ` Replayed as ${replayAs} onward: the dates are relabelled and the numbers are not, ` +
    'so this is what the weather did, not what it will do.'
  );
}

/** Asks for one day more than the span, because its last night runs into the next morning. */
async function fetchNights(
  request: ObservedRequest,
  end: Date,
): Promise<ReadonlyMap<string, NightAhead>> {
  const url = archiveUrl({
    ...request,
    endDate: formatIsoDate(addDays(end, 1)),
    daily: [],
    models: ARCHIVE_MODELS,
  });
  url.searchParams.delete('daily');
  url.searchParams.set('hourly', HOURLY_TEMPERATURE_VARIABLE);
  for (const [key, value] of Object.entries(EPOCH_TIME_FORMAT)) url.searchParams.set(key, value);
  const { hourly, timezone } = hourlyArchiveSchema.parse(
    await readOpenMeteo(url, request.timeoutMs),
  );
  return toObservedNights(hourly, timezone);
}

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
  url.searchParams.set(WIND_SPEED_UNIT_PARAMETER, WIND_SPEED_UNIT);

  const parsed = archiveSchema.parse(await readOpenMeteo(url, request.timeoutMs));
  const time = parsed.daily['time'];
  if (!Array.isArray(time)) throw new Error('The archive returned no time series.');

  const replayStart = request.replayAs === undefined ? null : parseIsoDate(request.replayAs);
  const nights = await fetchNights(request, end);
  const days = toObservedDays({ daily: parsed.daily, time, nights }, replayStart);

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
