import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { GeneratedArtefact } from '@trellis/artefacts';
import { climateCellKey, loadClimateCells } from '@trellis/climate';
import { DATA_DIR } from '@trellis/config';
import {
  indexCropsBySlug,
  lintCropSet,
  loadCropRecords,
  type CropRecord,
} from '@trellis/crop-schema';
import { gardenSpaceSchema, type Forecast, type GardenSpace } from '@trellis/domain';
import { readRecording } from '@trellis/weather';
import { parse as parseYaml } from 'yaml';

import { SEED, replaySeason, type ReplayedSeason } from './season.js';

/** Where the artefact goes, relative to the repository root. */
const ARTEFACT_PATH = 'apps/app/src/generated/seeded-season.ts';

/** How the generated file is indented before Prettier sees it. */
const JSON_INDENT = 2;

/**
 * The banner every generated file in this repository carries, and the two
 * sentences a reader of this one needs on top of it.
 */
const HEADER = `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the curated data under \`data/\`, run through the task
// engine one day at a time. See \`tools/season-seed\`.
// Regenerate with: pnpm seed:generate
//
// This is the garden the app opens on until onboarding and the scheduler
// exist. The candidates carry no language: the app synthesises each one in the
// gardener's own units, which is why a unit setting can change without this
// file moving.

import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, Forecast, GardenSpace, TaskCandidate } from '@trellis/domain';

/**
 * A candidate as it crosses a boundary that cannot carry a Date.
 *
 * The same shape a row from the database will arrive in when the scheduler
 * writes one, which is why the app revives it rather than reading it directly.
 */
export type WireCandidate = Omit<TaskCandidate, 'window_start' | 'window_end'> & {
  readonly window_start: string;
  readonly window_end: string;
};

/** One day of the seeded season, and what the engine released into it. */
export interface WireSeededDay {
  readonly date: string;
  readonly released: readonly WireCandidate[];
}

/** The whole seeded season, as the generator wrote it down. */
export interface WireSeededSeason {
  readonly space: GardenSpace;
  /**
   * The curated record for every crop this garden has planted, keyed by slug.
   *
   * The Garden tab states what each plant needs to grow in, and every figure on
   * that card is read from one of these rather than chosen. Only the crops the
   * space actually plants are here: the app has no crop browser, and bundling
   * the whole catalogue would put forty records in the binary to draw four.
   */
  readonly crops: Readonly<Record<string, CropRecord>>;
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly days: readonly WireSeededDay[];
}
`;

/** Reads the seeded space fixture and validates it against the garden schema. */
async function loadSeedSpace(): Promise<GardenSpace> {
  const file = path.join(DATA_DIR, SEED.spaceFile);
  return gardenSpaceSchema.parse(parseYaml(await readFile(file, 'utf8')));
}

/** Reads the committed recording the seeded season replays. */
async function loadSeedForecast(space: GardenSpace): Promise<Forecast> {
  const cellKey = climateCellKey(space.location.latitude, space.location.longitude);
  const recording = await readRecording(cellKey, SEED.firstDay);
  if (recording === null) {
    throw new Error(
      `No weather recording for ${cellKey} starting ${SEED.firstDay}. Record one with:\n` +
        `  pnpm weather:record --latitude ${String(space.location.latitude)} ` +
        `--longitude ${String(space.location.longitude)} ` +
        `--timezone ${space.location.timezone} --now ${SEED.firstDay}`,
    );
  }
  return recording;
}

/**
 * Reads everything the seeded garden is built from and replays its season.
 *
 * Every read happens here so that `replaySeason` stays a pure function of what
 * it is given, which is the same split the engine itself is built on.
 *
 * @returns The replayed season, and the forecast and space it was built from.
 * @throws {Error} When the curated data is unusable, naming the command that fixes it.
 */
export async function buildSeededSeason(): Promise<{
  readonly space: GardenSpace;
  readonly crops: Readonly<Record<string, CropRecord>>;
  readonly forecast: Forecast;
  readonly season: ReplayedSeason;
}> {
  const space = await loadSeedSpace();

  const { records, failures } = await loadCropRecords();
  if (failures.length > 0) {
    throw new Error(
      `${String(failures.length)} crop records failed to load. Run pnpm crops:validate.`,
    );
  }
  const lintIssues = lintCropSet(records);
  if (lintIssues.length > 0) {
    throw new Error(
      `${String(lintIssues.length)} crop consistency issues. Run pnpm crops:validate.`,
    );
  }

  const cellKey = climateCellKey(space.location.latitude, space.location.longitude);
  const climate = (await loadClimateCells()).get(cellKey);
  if (climate === undefined) {
    throw new Error(
      `No climate cell for ${cellKey}. Derive one with:\n` +
        `  pnpm climate:derive --latitude ${String(space.location.latitude)} ` +
        `--longitude ${String(space.location.longitude)} ` +
        `--timezone ${space.location.timezone} --today ${SEED.firstDay}`,
    );
  }

  const forecast = await loadSeedForecast(space);
  const bySlug = indexCropsBySlug(records);
  const season = replaySeason({ space, crops: bySlug, climate, forecast });
  return { space, crops: cropsPlantedIn(space, bySlug), forecast, season };
}

/**
 * The curated record for every crop the space has in the ground, keyed by slug.
 *
 * Sorted by slug so the artefact does not move when the plantings are reordered,
 * which is the same reason every other generator here writes in a stable order.
 *
 * @param space - The seeded space.
 * @param bySlug - Every loaded record.
 * @returns The subset the app needs.
 * @throws {Error} When a planting names a crop nothing curated, which the space
 *         fixture cannot express today but a hand-edited one could.
 */
function cropsPlantedIn(
  space: GardenSpace,
  bySlug: ReadonlyMap<string, CropRecord>,
): Readonly<Record<string, CropRecord>> {
  const slugs = [...new Set(space.plantings.map((planting) => planting.crop_slug))].sort();
  const planted: Record<string, CropRecord> = {};
  for (const slug of slugs) {
    const record = bySlug.get(slug);
    if (record === undefined) {
      throw new Error(`${space.id} plants "${slug}" and no curated record carries that slug.`);
    }
    planted[slug] = record;
  }
  return planted;
}

/**
 * The artefact the app imports.
 *
 * `JSON.stringify` is what turns each window into an ISO string, because that
 * is what `Date.prototype.toJSON` produces. The app reverses it in one place,
 * which is the same place a database row will be reversed.
 *
 * @returns The one generated file, unformatted. `formatArtefact` finishes it.
 */
export async function generateAll(): Promise<readonly GeneratedArtefact[]> {
  const { space, crops, forecast, season } = await buildSeededSeason();
  const value = {
    space,
    crops,
    climate: season.climate,
    climateWarning: season.climateWarning,
    forecast,
    days: season.days,
  };
  const contents = `${HEADER}
/** The season the app opens on. */
export const SEEDED_SEASON: WireSeededSeason = ${JSON.stringify(value, null, JSON_INDENT)};
`;
  return [{ path: ARTEFACT_PATH, contents }];
}
