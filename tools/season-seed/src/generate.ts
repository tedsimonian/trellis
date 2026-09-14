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

/** Where the seeded season goes, relative to the repository root. */
const ARTEFACT_PATH = 'apps/app/src/generated/seeded-season.ts';

/** Where the curated catalogue goes, relative to the repository root. */
const CATALOGUE_PATH = 'apps/app/src/generated/crop-catalogue.ts';

/** How the generated file is indented before Prettier sees it. */
const JSON_INDENT = 2;

/**
 * The banner every generated file in this repository carries, and the two
 * sentences a reader of this one needs on top of it.
 *
 * It states the week the recording behind this season covers, because that
 * week is the one thing here with an expiry date on it. A forecast reaches
 * seven days and this plan reaches the autumn frost, so from the eighth day
 * the app has no weather to draw and says so on its own quiet strip instead.
 * Written into the file so that the reach shows in the file and in its diff
 * rather than having to be counted out of two hundred rows.
 *
 * @param forecast - The recording this season was replayed against.
 * @returns The banner.
 * @throws {Error} When the recording carries no day at all, which no season can
 *         be built from and which the banner could not state.
 */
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
// past that. After the last of those days the day's own quiet strip states that
// the weather is out of date, which is what \`component-states.html\` asks for.
// Retake it with \`pnpm weather:record\`, move \`SEED\` in
// \`tools/season-seed/src/season.ts\` and the planting dates with it, then
// regenerate.

import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  Forecast,
  GardenSpace,
  HeldNote,
  TaskCandidate,
  TimeInvestment,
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
 * weekly budget, so work already promised in an existing space can move. The
 * captain accepted that cost on 12 August 2026 on one condition: the gardener
 * is told rather than having the plan quietly rewritten. This is what the day
 * reads to tell them.
 */
export interface WireReplan {
  /**
   * The day the line about this rebuild was first said, or null for never.
   *
   * The one value behind the line, and it moves one way: never said, then said
   * on this date, and never rewritten after that. \`scenario-add-space.html\`
   * takes the rule from \`foundations-dark-theme.html\`'s own band and states it
   * on 17 August 2026: the line is drawn while the stored date is today, so it
   * is said on the first day the day screen is opened after the rebuild, it
   * stands for the rest of that day, and it is gone by the morning after.
   *
   * The day the rebuild happened is deliberately not recorded, because keying
   * the line to it "loses the line entirely for every gardener who adds a space
   * in the evening and does not open the day again before midnight, which is
   * most of them".
   */
  readonly saidOn: string | null;
  /** How many jobs already promised changed the day or the window they sat on. */
  readonly movedJobs: number;
  /** What the gardener added, which the sentence names in its second slot. */
  readonly added: WireReplanAdded;
}

/**
 * What the gardener had just added when the plan was rebuilt.
 *
 * The sentence on the day was written for a space and says the same thing about
 * a plant, so \`scenario-add-planting.html\` made its noun a counted slot on
 * 17 August 2026 rather than writing a second sentence: "I have moved two jobs
 * to fit your new plants in." Recorded here rather than worked out later,
 * because by the morning the gardener reads it the only thing that still knows
 * what they did is the plan.
 */
export interface WireReplanAdded {
  /** Which noun the sentence takes. */
  readonly noun: 'space' | 'plant';
  /** How many of them, counted the way the moved jobs are. */
  readonly count: number;
}

/** One day of the seeded season, and what the engine released into it. */
export interface WireSeededDay {
  readonly date: string;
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
  const records = await loadValidatedCrops();
  // The guard is a judgement about a place rather than a step of the pass, so
  // it runs on the way in and the replay plans against whatever it hands back.
  // See `replaySeason` in `@trellis/task-engine`.
  const { cell: guarded, warning: climateWarning } = await loadGuardedCell(space, SEED.firstDay);

  const forecast = await loadSeedForecast(space);
  const bySlug = indexCropsBySlug(records);
  const season = replaySeason({
    spaces: [space],
    crops: bySlug,
    climate: guarded,
    // The one crossing from the committed recording to the series the rules
    // read; see `readForecast` in `@trellis/domain`.
    forecast: readForecast(forecast),
    // The day the three seed files are pinned to, which is the day the
    // recording opens on. Named rather than read off the forecast, so the
    // artefact is planned from the day `SEED` states even if a recording ever
    // loses its first row.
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
 * changes that: step 6 narrows the whole curated set for one place and the
 * whole catalogue in front of it lists every crop that was left off, with the
 * reason. Neither can be assembled from a subset.
 */
const CATALOGUE_HEADER = `// GENERATED FILE. DO NOT EDIT.
// Source of truth: the curated crop records under \`data/crops\`.
// Regenerate with: pnpm generate
//
// Every curated record, in slug order, because the onboarding shortlist
// narrows the whole set for one place and the whole catalogue in front of it
// has to name what was left off. See \`tools/season-seed\`.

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
  const value = {
    spaces: [space],
    crops,
    climate,
    climateWarning,
    forecast,
    // Nobody was asked, because the seeded garden has no gardener behind it, and
    // it has never been rebuilt because nothing has been added to it.
    timeInvestment: null,
    replan: null,
    days: season.days,
  };
  const contents = `${headerFor(forecast)}
/** The season the curated data produces, run through the task engine one day at a time. */
export const SEEDED_SEASON: WireSeededSeason = ${JSON.stringify(value, null, JSON_INDENT)};
`;
  return [{ path: ARTEFACT_PATH, contents }, cropCatalogue(catalogue)];
}
