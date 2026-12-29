import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { type CropRecord, indexCropsBySlug } from '@trellis/crop-schema';
import {
  type CalendarDay,
  type ClimateCell,
  type Forecast,
  type ForecastDay,
  forecastDaySchema,
  forecastSchema,
  type GardenSpace,
  type TaskCandidate,
} from '@trellis/domain';
import { loadGuardedCell, loadValidatedCrops } from '@trellis/garden-loader';
import type { ReplayedSeason } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';

export const MINNEAPOLIS_RECORDING = '44.98_-93.26_2027-03-01.json';
export const FLAGSTAFF_RECORDING = '35.14_-111.67_2027-03-01.json';
export const PHOENIX_RECORDING = '33.45_-112.07_2027-09-01.json';

export type DatedRelease = TaskCandidate & { readonly on: CalendarDay };

export async function loadSeasonRecording(file: string): Promise<Forecast> {
  return forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, file), 'utf8')),
  );
}

/**
 * Changes a recorded day and gives the night that begins on its evening the same low and the same
 * chance of frost, so one figure moves both.
 */
export function dayAndItsNight(day: ForecastDay, change: Record<string, unknown>): ForecastDay {
  const changed = forecastDaySchema.parse({ ...day, ...change });
  if (changed.frost_band === null) return { ...changed, night_ahead: undefined };
  const { temperature_min_c, frost_probability, frost_band, frost_member_count } = changed;
  return {
    ...changed,
    night_ahead: { temperature_min_c, frost_probability, frost_band, frost_member_count },
  };
}

export async function loadCropIndex(): Promise<ReadonlyMap<string, CropRecord>> {
  return indexCropsBySlug(await loadValidatedCrops());
}

/**
 * Reads the space's climate cell through the frost-date guard, as the engine reads it.
 *
 * @param today - names the day in the derive hint when no cell has been derived for the space
 */
export async function loadClimate(space: GardenSpace, today: CalendarDay): Promise<ClimateCell> {
  return (await loadGuardedCell(space, today)).cell;
}

export function datedReleases(season: ReplayedSeason): readonly DatedRelease[] {
  return season.days.flatMap((day) =>
    day.released.map((candidate) => ({ ...candidate, on: day.date })),
  );
}
