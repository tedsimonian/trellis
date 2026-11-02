import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { WEATHER_FIXTURE_DIR } from '@trellis/config';
import { forecastSchema, type Forecast } from '@trellis/domain';

export const SEASON_FIXTURE_DIR = path.join(WEATHER_FIXTURE_DIR, 'seasons');

function fixturePath(cellKey: string, date: string, directory: string): string {
  return path.join(directory, `${cellKey.replace(',', '_')}_${date}.json`);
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
