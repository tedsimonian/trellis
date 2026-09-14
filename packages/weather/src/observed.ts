import {
  addDays,
  type Forecast,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  forecastSchema,
  formatIsoDate,
  FROST_THRESHOLD_C,
  isCalendarDay,
  parseIsoDate,
  positiveInt,
  unitInterval,
} from '@trellis/domain';
import { archiveUrl } from '@trellis/climate';
import { readOpenMeteo } from '@trellis/open-meteo';
import { z } from 'zod';

import { frostBandFor } from './frost.js';
import { WIND_SPEED_UNIT, WIND_SPEED_UNIT_PARAMETER, sunshineFraction } from './open-meteo.js';

/** The 6 cm reference depth falls inside Open-Meteo's fixed 0 to 7 cm band. */
const SOIL_TEMPERATURE_VARIABLE = 'soil_temperature_0_to_7cm_mean';

// ERA5-Land runs at a finer grid but publishes no precipitation through this API, so ERA5 supplies that.
const ARCHIVE_MODELS: readonly string[] = ['era5_land', 'era5'];

/** A reanalysis reports one realisation, so the member count is one. */
const OBSERVED_MEMBER_COUNT = positiveInt(1);

const archiveSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  daily: z.record(z.string(), z.union([z.array(z.string()), z.array(z.number().nullable())])),
});

const WIND_VARIABLE = 'wind_speed_10m_max';

const EVAPOTRANSPIRATION_VARIABLE = 'et0_fao_evapotranspiration';

// ERA5-Land publishes no sunshine, wind or evapotranspiration here, so those come from ERA5 and its coarser 25 km grid.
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

/** The archive keys every series by variable and model, as `temperature_2m_min_era5`. */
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

export function toObservedDays(
  daily: DailyBlock,
  time: readonly unknown[],
  replayStart: Date | null,
): ForecastDay[] {
  const days: ForecastDay[] = [];

  time.forEach((date, index) => {
    if (typeof date !== 'string' || !isCalendarDay(date)) return;
    const minimum = firstAvailable(daily, 'temperature_2m_min', index);
    const maximum = firstAvailable(daily, 'temperature_2m_max', index);
    const precipitation = firstAvailable(daily, 'precipitation_sum', index);
    const soilTemperature = firstAvailable(daily, SOIL_TEMPERATURE_VARIABLE, index);
    const sunshine = firstAvailable(daily, 'sunshine_duration', index);
    const daylight = firstAvailable(daily, 'daylight_duration', index);
    if (minimum === null || maximum === null || precipitation === null) return;

    const probability = minimum <= FROST_THRESHOLD_C ? unitInterval(1) : unitInterval(0);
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

export function replayNoteFor(replayAs: string | undefined): string {
  if (replayAs === undefined) return '';
  return (
    ` Replayed as ${replayAs} onward: the dates are relabelled and the numbers are not, ` +
    'so this is what the weather did, not what it will do.'
  );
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
