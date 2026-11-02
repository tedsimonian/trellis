import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { GeneratedArtefact } from '@trellis/artefacts';
import { climateCellKey } from '@trellis/climate';
import { DATA_DIR } from '@trellis/config';
import { indexCropsBySlug, type CropRecord } from '@trellis/crop-schema';
import { loadGuardedCell, loadValidatedCrops } from '@trellis/garden-loader';
import {
  gardenSpaceSchema,
  readForecast,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
} from '@trellis/domain';
import { replaySeason, type ReplayedSeason } from '@trellis/task-engine';
import { readRecording } from '@trellis/weather';
import { parse as parseYaml } from 'yaml';

import { SEED } from './season.js';

const ARTEFACT_PATH = 'apps/app/src/generated/seeded-season.ts';

const CATALOGUE_PATH = 'apps/app/src/generated/crop-catalogue.ts';

const JSON_INDENT = 2;

function headerFor(forecast: Forecast): string {
  const from = forecast.days.at(0)?.date;
  const to = forecast.days.at(-1)?.date;
  if (from === undefined || to === undefined) {
    throw new Error('The seeded recording carries no day, so there is no season to write.');
  }
  return `// GENERATED FILE. DO NOT EDIT. Regenerate with: pnpm generate
// Source of truth: the curated data under \`data/\`, run through the task engine. See \`tools/season-seed\`.
// The forecast covers ${from} to ${to}. After that the day's quiet strip says the weather is out of date.
// Retake it with \`pnpm weather:record\`, move \`SEED\` in \`tools/season-seed/src/season.ts\` and the planting dates, then regenerate.

import { calendarDay, positiveInt, unitInterval } from '@trellis/domain';

import type { WireSeededSeason } from '../model/wire-season';

export type {
  WireCandidate,
  WireReplan,
  WireReplanAdded,
  WireSeededDay,
  WireSeededSeason,
} from '../model/wire-season';
`;
}

async function loadSeedSpace(): Promise<GardenSpace> {
  const file = path.join(DATA_DIR, SEED.spaceFile);
  return gardenSpaceSchema.parse(parseYaml(await readFile(file, 'utf8')));
}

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

export async function buildSeededSeason(): Promise<{
  readonly space: GardenSpace;
  readonly crops: Readonly<Record<string, CropRecord>>;
  readonly forecast: Forecast;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
  readonly season: ReplayedSeason;
  readonly catalogue: readonly CropRecord[];
}> {
  const space = await loadSeedSpace();
  const records = await loadValidatedCrops();
  const { cell: guarded, warning: climateWarning } = await loadGuardedCell(space, SEED.firstDay);

  const forecast = await loadSeedForecast(space);
  const bySlug = indexCropsBySlug(records);
  const season = replaySeason({
    spaces: [space],
    crops: bySlug,
    climate: guarded,
    forecast: readForecast(forecast),
    from: SEED.firstDay,
  });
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

const CATALOGUE_HEADER = `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the curated crop records under \`data/crops\`.
// Regenerate with: pnpm generate
//
// Every curated record, in slug order, because the onboarding shortlist
// narrows the whole set for one place and the whole catalogue in front of it
// has to name what was left off. See \`tools/season-seed\`.

import type { CropRecord } from '@trellis/crop-schema/pure';
`;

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

const CALENDAR_DAY_KEYS: readonly string[] = [
  'date',
  'on',
  'saidOn',
  'stage_entered_on',
  'started_on',
  'last_hardened_off_on',
  'last_watered_on',
  'shade_up_until',
  'still_picking_said_on',
  'ended_said_on',
  'ended_on',
  'last_clear_night',
  'resting_since',
  'rest_offered_on',
  'still_tending_said_on',
  'rested_while_away_on',
  'opens_on',
  'last_sowing_on',
  'shut_on',
  'next_chance_on',
];

const POSITIVE_INT_KEYS: readonly string[] = [
  'quantity',
  'planting_year_index',
  'glazing_layers',
  'frost_member_count',
  'amount',
];

const UNIT_INTERVAL_KEYS: readonly string[] = [
  'frost_probability',
  'precipitation_probability',
  'sunshine_fraction',
];

function wrapped(json: string, keys: readonly string[], call: string, pattern: string): string {
  return json.replace(
    new RegExp(`"(${keys.join('|')})": (${pattern})`, 'g'),
    (_match, key: string, value: string) => `"${key}": ${call}(${value})`,
  );
}

function withBrandedValues(json: string): string {
  const days = json.replace(
    new RegExp(`"(${CALENDAR_DAY_KEYS.join('|')})": "(\\d{4}-\\d{2}-\\d{2})"`, 'g'),
    (_match, key: string, day: string) => `"${key}": calendarDay('${day}')`,
  );
  const counted = wrapped(days, POSITIVE_INT_KEYS, 'positiveInt', '[1-9][0-9]*');
  return wrapped(counted, UNIT_INTERVAL_KEYS, 'unitInterval', '[0-9]+(?:\\.[0-9]+)?(?:e-?[0-9]+)?');
}

// JSON.stringify writes each window as an ISO string, because that is what
// Date.prototype.toJSON produces.
export async function generateAll(): Promise<readonly GeneratedArtefact[]> {
  const { space, crops, forecast, climate, climateWarning, season, catalogue } =
    await buildSeededSeason();
  const value = {
    spaces: [space],
    crops,
    climate,
    climateWarning,
    forecast,
    timeInvestment: null,
    replan: null,
    days: season.days,
  };
  const contents = `${headerFor(forecast)}
/** The season the curated data produces, run through the task engine one day at a time. */
export const SEEDED_SEASON: WireSeededSeason = ${withBrandedValues(JSON.stringify(value, null, JSON_INDENT))};
`;
  return [{ path: ARTEFACT_PATH, contents }, cropCatalogue(catalogue)];
}
