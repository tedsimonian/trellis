import { parseArgs } from 'node:util';

import { climateCellKey, PLACE_OPTIONS, placeFromFlags, type Place } from '@trellis/climate';
import { loadEnv, requiredFlag, type TrellisEnv } from '@trellis/config';
import { percentOf, type Forecast, type ForecastDay } from '@trellis/domain';

import { frostProviderFor } from './frost.js';
import { fetchObserved } from './observed.js';
import { fetchForecast } from './open-meteo.js';
import { SEASON_FIXTURE_DIR, writeRecording } from './source.js';

const SUCCESS = 0;

const WEATHER_OPTIONS = {
  ...PLACE_OPTIONS,
  now: { type: 'string' },
  days: { type: 'string' },
  'observed-from': { type: 'string' },
  'replay-as': { type: 'string' },
} as const;

interface RecordedFlags {
  readonly observedFrom: string;
  readonly replayAs: string | undefined;
  readonly days: number | undefined;
}

function fetchRecorded(
  env: TrellisEnv,
  place: Place,
  now: Date,
  { observedFrom, replayAs, days }: RecordedFlags,
): Promise<Forecast> {
  return fetchObserved(
    {
      host: env.TRELLIS_ARCHIVE_HOST,
      ...place,
      cellKey: climateCellKey(place.latitude, place.longitude),
      timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
      startDate: observedFrom,
      days,
      replayAs,
    },
    now,
  );
}

function fetchUpcoming(env: TrellisEnv, place: Place, now: Date): Promise<Forecast> {
  return fetchForecast(
    {
      host: env.TRELLIS_FORECAST_HOST,
      ...place,
      cellKey: climateCellKey(place.latitude, place.longitude),
      timeoutMs: env.TRELLIS_REQUEST_TIMEOUT_MS,
      provider: frostProviderFor(env.TRELLIS_FROST_PROVIDER),
      apiKey: env.TRELLIS_OPEN_METEO_API_KEY,
    },
    now,
  );
}

function frostSummary(day: ForecastDay): string {
  if (day.frost_band === null) return 'no model answered';
  return `${String(Math.round(percentOf(day.frost_probability)))}% ${day.frost_band}`;
}

function dayLine(day: ForecastDay): string {
  return (
    `  ${day.date}  tmin ${day.temperature_min_c.toFixed(1)}C  tmax ${day.temperature_max_c.toFixed(1)}C  ` +
    `rain ${day.precipitation_mm.toFixed(1)}mm  soil ${day.soil_temperature_c?.toFixed(1) ?? '-'}C  ` +
    `wind ${day.wind_speed_max_kmh?.toFixed(1) ?? '-'}km/h  ` +
    `et0 ${day.reference_evapotranspiration_mm?.toFixed(2) ?? '-'}mm  ` +
    `P(frost) ${frostSummary(day)}`
  );
}

function fetchFor(
  env: TrellisEnv,
  place: Place,
  now: Date,
  recorded: Omit<RecordedFlags, 'observedFrom'>,
  observedFrom: string | undefined,
): Promise<Forecast> {
  return observedFrom === undefined
    ? fetchUpcoming(env, place, now)
    : fetchRecorded(env, place, now, { ...recorded, observedFrom });
}

function daysFrom(days: string | undefined): number | undefined {
  return days === undefined ? undefined : Number(days);
}

function printDays(forecast: Forecast): void {
  for (const day of forecast.days) console.log(dayLine(day));
}

export async function run(argv: readonly string[]): Promise<number> {
  const { values } = parseArgs({ args: [...argv.slice(2)], options: WEATHER_OPTIONS });
  const env = loadEnv();
  const place = placeFromFlags(values);
  const now = new Date(`${requiredFlag('now', values.now)}T00:00:00Z`);
  const days = daysFrom(values.days);

  const forecast = await fetchFor(
    env,
    place,
    now,
    { replayAs: values['replay-as'], days },
    values['observed-from'],
  );
  const written = await writeRecording(
    forecast,
    days === undefined ? undefined : SEASON_FIXTURE_DIR,
  );
  console.log(forecast.provenance);
  if (days === undefined) printDays(forecast);
  console.log(`wrote ${written}, ${String(forecast.days.length)} days`);
  return SUCCESS;
}
