import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { WEATHER_FIXTURE_DIR, type WeatherSource } from '@trellis/config';
import {
  FORECAST_HORIZON_DAYS,
  addDays,
  differenceInDays,
  forecastSchema,
  formatIsoDate,
  type Forecast,
} from '@trellis/domain';

import type { ForecastRequest } from './open-meteo.js';
import { fetchForecast } from './open-meteo.js';

export type ResolvedSource = 'live' | 'fixture';

export interface SourcedForecast {
  readonly forecast: Forecast;
  readonly resolved: ResolvedSource;
}

export const SEASON_FIXTURE_DIR = path.join(WEATHER_FIXTURE_DIR, 'seasons');

function fixturePath(cellKey: string, date: string, directory: string): string {
  return path.join(directory, `${cellKey.replace(',', '_')}_${date}.json`);
}

export function liveCoversDate(today: Date, requested: Date): boolean {
  const offset = differenceInDays(today, requested);
  return offset >= 0 && offset < FORECAST_HORIZON_DAYS;
}

export async function readRecording(
  cellKey: string,
  date: string,
  directory: string = WEATHER_FIXTURE_DIR,
): Promise<Forecast | null> {
  try {
    const text = await readFile(fixturePath(cellKey, date, directory), 'utf8');
    return forecastSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

export async function findRecordingCovering(
  cellKey: string,
  date: Date,
  directory: string = WEATHER_FIXTURE_DIR,
): Promise<Forecast | null> {
  for (let back = 0; back < FORECAST_HORIZON_DAYS; back += 1) {
    const candidate = await readRecording(cellKey, formatIsoDate(addDays(date, -back)), directory);
    if (candidate === null) continue;
    if (candidate.days.some((day) => day.date === formatIsoDate(date))) return candidate;
  }
  return null;
}

export async function writeRecording(
  forecast: Forecast,
  directory: string = WEATHER_FIXTURE_DIR,
): Promise<string> {
  const first = forecast.days[0];
  if (first === undefined) throw new Error('A recording with no days cannot be replayed.');
  await mkdir(directory, { recursive: true });
  const target = fixturePath(forecast.cell_key, first.date, directory);
  await writeFile(target, `${JSON.stringify(forecast, null, 2)}\n`, 'utf8');
  return target;
}

export async function listRecordings(
  directory: string = WEATHER_FIXTURE_DIR,
): Promise<readonly string[]> {
  try {
    return (await readdir(directory)).filter((name) => name.endsWith('.json')).sort();
  } catch {
    return [];
  }
}

export interface ResolveOptions {
  readonly source: WeatherSource;
  readonly today: Date;
  readonly requested: Date;
  readonly fixtureDir?: string | undefined;
}

export async function resolveForecast(
  request: ForecastRequest,
  options: ResolveOptions,
): Promise<SourcedForecast> {
  const wantsLive =
    options.source === 'live' ||
    (options.source === 'auto' && liveCoversDate(options.today, options.requested));

  if (wantsLive) {
    return { forecast: await fetchForecast(request, options.today), resolved: 'live' };
  }

  const recording = await findRecordingCovering(
    request.cellKey,
    options.requested,
    options.fixtureDir,
  );
  if (recording !== null) return { forecast: recording, resolved: 'fixture' };

  const available = await listRecordings(options.fixtureDir);
  throw new Error(
    `No weather for ${request.cellKey} on ${formatIsoDate(options.requested)}. ` +
      `A live forecast covers only ${String(FORECAST_HORIZON_DAYS)} days from today, and no recording covers that date. ` +
      `Record one with: pnpm weather:record -- --latitude ${String(request.latitude)} --longitude ${String(request.longitude)} ` +
      `--timezone ${request.timezone} --shift-to ${formatIsoDate(options.requested)}\n` +
      `Recordings on disk: ${available.length === 0 ? 'none' : available.join(', ')}`,
  );
}
