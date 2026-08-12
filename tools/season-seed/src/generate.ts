import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { GeneratedArtefact } from '@trellis/artefacts';
import { climateCellKey, guardFrostDates, loadClimateCells } from '@trellis/climate';
import { DATA_DIR } from '@trellis/config';
import {
  indexCropsBySlug,
  lintCropSet,
  loadCropRecords,
  type CropRecord,
} from '@trellis/crop-schema';
import {
  gardenSpaceSchema,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
} from '@trellis/domain';
import { replaySeason, type ReplayedSeason } from '@trellis/task-engine';
import { readRecording } from '@trellis/weather';
import { parse as parseYaml } from 'yaml';

import { SEED } from './season.js';

/** Where the seeded season goes, relative to the repository root. */
const ARTEFACT_PATH = 'apps/app/src/generated/seeded-season.ts';

/** Where the curated catalogue goes, relative to the repository root. */
const CATALOGUE_PATH = 'apps/app/src/generated/crop-catalogue.ts';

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
  /** The cell the season was planned against, which is the guarded one. */
  readonly climate: ClimateCell;
  /** What the terrain guard said, or null where it had nothing to say. */
  readonly climateWarning: string | null;
  readonly season: ReplayedSeason;
  /** Every curated record, which the onboarding shortlist narrows. */
  readonly catalogue: readonly CropRecord[];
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
  // The guard is a judgement about a place rather than a step of the pass, so
  // it runs here and the replay plans against whatever it hands back. See
  // `replaySeason` in `@trellis/task-engine`.
  const { cell: guarded, warning: climateWarning } = guardFrostDates(climate);
  const season = replaySeason({ space, crops: bySlug, climate: guarded, forecast });
  return {
    space,
    crops: cropsPlantedIn(space, bySlug),
    forecast,
    climate: guarded,
    climateWarning,
    season,
    catalogue: records,
  };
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
 * The banner the catalogue carries, and why it exists at all.
 *
 * The seeded season deliberately writes only the crops its own space plants,
 * because the app had no crop browser and bundling the catalogue would have put
 * every record in the binary to draw four. Onboarding is the reader that
 * changes that: step 7 narrows the whole curated set for one place and the
 * escape route behind it lists every crop that was left off, with the reason.
 * Neither can be assembled from a subset.
 */
const CATALOGUE_HEADER = `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the curated crop records under \`data/crops\`.
// Regenerate with: pnpm seed:generate
//
// Every curated record, in slug order, because the onboarding shortlist
// narrows the whole set for one place and the escape route behind it has to
// name what was left off. See \`tools/season-seed\`.

import type { CropRecord } from '@trellis/crop-schema/pure';
`;

/**
 * Every curated crop record, keyed by slug and sorted.
 *
 * Sorted so the artefact does not move when a file is added in the middle of
 * the directory, which is the same reason every other generator here writes in
 * a stable order.
 *
 * @param records - Every loaded record.
 * @returns The catalogue artefact.
 */
function cropCatalogue(records: readonly CropRecord[]): GeneratedArtefact {
  const bySlug: Record<string, CropRecord> = {};
  for (const record of [...records].sort((a, b) => a.slug.localeCompare(b.slug))) {
    bySlug[record.slug] = record;
  }
  const contents = `${CATALOGUE_HEADER}
/** Every curated crop, keyed by slug. */
export const CROP_CATALOGUE: Readonly<Record<string, CropRecord>> = ${JSON.stringify(bySlug, null, JSON_INDENT)};
`;
  return { path: CATALOGUE_PATH, contents };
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
  const { space, crops, forecast, climate, climateWarning, season, catalogue } =
    await buildSeededSeason();
  const value = { space, crops, climate, climateWarning, forecast, days: season.days };
  const contents = `${HEADER}
/** The season the app opens on. */
export const SEEDED_SEASON: WireSeededSeason = ${JSON.stringify(value, null, JSON_INDENT)};
`;
  return [{ path: ARTEFACT_PATH, contents }, cropCatalogue(catalogue)];
}
