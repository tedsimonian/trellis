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

/**
 * Where a forecast came from, resolved for one requested date.
 *
 * The simulator prints this. A replayed day must never look like a live one,
 * because the whole value of a replay is knowing which it was.
 */
export type ResolvedSource = 'live' | 'fixture';

/** The forecast plus the honest label for where it came from. */
export interface SourcedForecast {
  readonly forecast: Forecast;
  readonly resolved: ResolvedSource;
}

/**
 * Where a whole-season recording lives.
 *
 * A subdirectory rather than a naming convention, because the two kinds of
 * recording are read by different things and must never be picked up by
 * accident. A week-long recording stands in for a forecast and `resolveForecast`
 * may reach for one; a season recording is hundreds of days of measured weather
 * and is only ever read by `pnpm simulate:season`, which re-slices it to the
 * forecast horizon on every simulated day. Handing one to the engine whole would
 * be handing it foresight.
 */
export const SEASON_FIXTURE_DIR = path.join(WEATHER_FIXTURE_DIR, 'seasons');

function fixturePath(cellKey: string, date: string, directory: string): string {
  return path.join(directory, `${cellKey.replace(',', '_')}_${date}.json`);
}

/**
 * Whether a live forecast can cover the requested date.
 *
 * The forecast endpoint serves today through today plus six. Anything outside
 * that has to come from a recording, and pretending otherwise would mean
 * reasoning over numbers the source never published.
 */
export function liveCoversDate(today: Date, requested: Date): boolean {
  const offset = differenceInDays(today, requested);
  return offset >= 0 && offset < FORECAST_HORIZON_DAYS;
}

/**
 * Reads a committed recording, replaying it with its own provenance intact.
 *
 * @param cellKey - The rounded coordinate the recording belongs to.
 * @param date - The first day of the recording.
 * @param directory - Where recordings live. Defaults to `data/fixtures/weather`.
 * @returns The recorded forecast, or null when there is none for that day.
 */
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

/**
 * Finds the recording whose window contains a date.
 *
 * A recording covers seven days, so a date three days into a recording is still
 * served by it. The alternative is one file per day, which would be seven times
 * the data saying the same thing.
 *
 * @param cellKey - The rounded coordinate.
 * @param date - The date that must fall inside the recording.
 * @param directory - Where recordings live.
 * @returns The recording, or null.
 */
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

/** Writes a recording so a simulator run can be replayed exactly. */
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

/** Lists the recordings on disk, for an error message that helps rather than scolds. */
export async function listRecordings(
  directory: string = WEATHER_FIXTURE_DIR,
): Promise<readonly string[]> {
  try {
    return (await readdir(directory)).filter((name) => name.endsWith('.json')).sort();
  } catch {
    return [];
  }
}

/** Everything the resolver needs beyond the request itself. */
export interface ResolveOptions {
  readonly source: WeatherSource;
  readonly today: Date;
  readonly requested: Date;
  readonly fixtureDir?: string | undefined;
}

/**
 * Picks a weather source for a requested date and returns the forecast.
 *
 * `auto` is the honest default. It serves a live forecast when the requested
 * date is inside the horizon a live forecast covers, and a committed recording
 * otherwise, because the alternative is a number nobody published. The plan's
 * own worked example asks for a date that is neither today nor in the past, so
 * this resolution is not an edge case: it is the normal path for planning a
 * season before it arrives.
 *
 * @param request - The forecast request, already carrying a frost provider.
 * @param options - Which source to use, and the two dates that decide it.
 * @returns The forecast and the label for where it actually came from.
 * @throws {Error} When the chosen source has nothing for that date.
 */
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
