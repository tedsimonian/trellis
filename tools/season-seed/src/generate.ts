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
  return `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the curated data under \`data/\`, run through the task
// engine one day at a time. See \`tools/season-seed\`.
// Regenerate with: pnpm generate
//
// What the app reads here are the wire types declared below: \`WireSeededSeason\`
// and the shapes under it are how a season crosses a boundary that cannot
// carry a Date. Nothing reads \`SEEDED_SEASON\` itself yet, so \`.fallowrc.json\`
// carries an \`ignoreExports\` entry for it. It stays because it is the only part
// of this file that moves when the curated data moves, so it is what
// \`pnpm generate:check\` compares, and because it is a worked example of the
// shape Supabase will hand over once the scheduler writes rows.
//
// The candidates carry no language: the app synthesises each one in the
// gardener's own units, which is why a unit setting can change without this
// file moving.
//
// The forecast behind it covers ${from} to ${to} and nothing
// past that. After the last of those days the day's own quiet strip
// states that the weather is out of date. Retake it with \`pnpm
// weather:record\`, move \`SEED\` in \`tools/season-seed/src/season.ts\` and
// the planting dates with it, then regenerate.

import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  calendarDay,
  positiveInt,
  unitInterval,
  type CalendarDay,
  type ClimateCell,
  type Forecast,
  type GardenSpace,
  type HeldNote,
  type TaskCandidate,
  type TimeInvestment,
} from '@trellis/domain';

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

/**
 * What the last rebuild of a plan moved, which is the one thing a re-plan owes
 * the gardener.
 *
 * Adding a space re-plans from today across every space under the one shared
 * weekly budget, so work already promised in an existing space can move. That
 * cost is accepted on one condition: the gardener is told rather than having
 * the plan quietly rewritten. This is what the day reads to tell them.
 */
export interface WireReplan {
  /**
   * The day the line about this rebuild was first said, or null for never.
   *
   * The one value behind the line, and it moves one way: never said, then said
   * on this date, and never rewritten after that. The line is drawn while the
   * stored date is today, so it is said on the first day the day screen is
   * opened after the rebuild, it stands for the rest of that day, and it is
   * gone by the morning after.
   *
   * The day the rebuild happened is deliberately not recorded, because keying
   * the line to it "loses the line entirely for every gardener who adds a space
   * in the evening and does not open the day again before midnight, which is
   * most of them".
   */
  readonly saidOn: CalendarDay | null;
  /** How many jobs already promised changed the day or the window they sat on. */
  readonly movedJobs: number;
  /** What the gardener added or moved, which the sentence names. */
  readonly added: WireReplanAdded;
}

/**
 * What the gardener had just added, or the city they moved to, when the plan was rebuilt.
 *
 * The sentence on the day was written for a space and says the same thing about
 * a plant, so its noun is a counted slot rather than a second sentence: "I have
 * moved two jobs to fit your new plants in." A city takes its own sentence.
 * Recorded here rather than worked
 * out later, because by the morning the gardener reads it the only thing that
 * still knows what they did is the plan.
 */
export interface WireReplanAdded {
  /** Which noun the sentence takes. */
  readonly noun: 'space' | 'plant' | 'city';
  /** How many of them, counted the way the moved jobs are. */
  readonly count: number;
}

/** One day of the seeded season, and what the engine released into it. */
export interface WireSeededDay {
  readonly date: CalendarDay;
  readonly released: readonly WireCandidate[];
  /**
   * What the day decided not to ask for, filtered to the closed vocabulary.
   *
   * Never the engine's own sentence. A rule that declines writes a reason for a
   * log, and those are uncapped, ungated, and in one family are the product
   * admitting a curation hole. Only a value from the set \`@trellis/domain\`'s
   * \`held.ts\` closes reaches a phone, and a hold with no such value is dropped
   * rather than carried. See \`SeededDay\` in \`packages/task-engine\`.
   */
  readonly held: readonly HeldNote[];
  /**
   * The jobs the weekly budget held back on this day and had not released by
   * its end, each named by its hold key.
   *
   * Never drawn. A rebuild hands the days behind today back to the engine, and
   * this is how it learns how long each job has already waited, so a job held a
   * week jumps the budget on the day it would have without the rebuild.
   */
  readonly heldByBudget: readonly string[];
  /**
   * What this day released and a later rebuild took back.
   *
   * A weather card the fresh generator no longer proposes, or one a sharper
   * candidate replaced. Nothing draws it, because every screen reads
   * \`released\`; it is kept rather than deleted because the days behind today
   * are handed back to the engine as the work the garden is already carrying,
   * and a card that really did go out goes on spending the slot of the
   * gardener's week that it spent. See \`SeededDay\` in \`packages/task-engine\`.
   *
   * Empty on every day the generator writes, because the generator walks a
   * season once and never rebuilds it.
   */
  readonly withdrawn: readonly WireCandidate[];
}

/** The whole seeded season, as the generator wrote it down. */
export interface WireSeededSeason {
  /**
   * The gardener's spaces, in the order they were added.
   *
   * A list even where there is one, because a garden grows: adding a space
   * re-plans every space under the one shared weekly budget, so nothing above
   * this shape may assume a garden has exactly one bed in it.
   */
  readonly spaces: readonly GardenSpace[];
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
  /**
   * How much time the gardener said they would give, or null where nobody asked.
   *
   * Recorded on the plan because it is what the plan was built with, and
   * because rebuilding it has to spend the same week rather than a fresh one.
   * The three \`profiles.time_investment_*\` columns are its real home; it lives
   * here until the app writes that table at run time, in the same way the two
   * unit settings live on the device.
   *
   * An amount, a unit and a period rather than the figure the planner reasons
   * in, because what the gardener said is what a surface has to be able to say
   * back to them, and minutes a week is a crossing every reader can make.
   *
   * Null is not an answer and does not stand in for one: it means nobody was
   * asked, which leaves the per-day and per-space caps to do the work on their
   * own. That is what the seeded season carries.
   */
  readonly timeInvestment: TimeInvestment | null;
  /** What the last rebuild moved, or null for a plan built once and left alone. */
  readonly replan: WireReplan | null;
  readonly days: readonly WireSeededDay[];
}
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
