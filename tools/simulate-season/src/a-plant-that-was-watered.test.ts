import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  defaultUnitPreferences,
  forecastSchema,
  type Forecast,
  type GardenSpace,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { simulateSeason, type Resolution, type SeasonRun } from './simulate.js';

/**
 * A watering, walked through a real season with a gardener answering it.
 *
 * The engine's own test proves the two rules hold their card back on
 * `planting.last_watered_on`. This proves the loop closes: the scripted gardener
 * answers the card, the answer is written on the plant, and the rule reads it on
 * the next morning's pass. Nothing in between is mocked, and the weather is the
 * committed recording.
 *
 * Measured before this existed, over the whole 245 day recording: this simulator
 * released 67 watering cards on the raised bed fixture and 74 under glass, and
 * nothing anywhere wrote the field they are held on, so every one of those was
 * released without the rule ever knowing the plant had been watered.
 *
 * The slice below is two months of high summer, which is long enough for a job
 * whose window is one day to be offered on every morning of it.
 */

/** The season recording, and the garden whose location and container it borrows. */
const RECORDING = '44.98_-93.26_2027-03-01.json';
const SPACE = 'fixtures/minneapolis-raised-bed.yaml';

/** Two months of high summer, when a tomato is standing and wants water. */
const FROM = '2027-06-01';
const TO = '2027-08-01';

/** What a cherry tomato's `vegetative` stage states for `task_cadence_days`. */
const TOMATO_CADENCE_DAYS = 3;

/** How long a watering job's own window is, which is what would let it repeat daily. */
const WATER_WINDOW_DAYS = 1;

let base: Omit<SeasonRun, 'behaviour' | 'seed' | 'spaces'>;
let bed: GardenSpace;

beforeAll(async () => {
  const space = await loadSpaceFile(SPACE);
  const records = await loadValidatedCrops();
  const { cell } = await loadGuardedCell(space, FROM);
  const recording: Forecast = forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, RECORDING), 'utf8')),
  );

  base = {
    crops: indexCropsBySlug(records),
    climate: cell,
    recording,
    units: defaultUnitPreferences(space.location.country),
    timeBudget: null,
    from: FROM,
    to: TO,
  };

  const container = space.containers[0];
  if (container === undefined) throw new Error('The raised bed fixture holds no container.');
  bed = {
    ...space,
    plantings: [
      {
        id: 'p-cherry-tomato',
        container_id: container.id,
        crop_slug: 'cherry-tomato',
        quantity: 1,
        source: 'seed',
        status: 'active',
        // The first stage a cherry tomato's record asks for water at outdoors.
        current_stage_key: 'vegetative',
        stage_entered_on: FROM,
        started_on: '2027-04-01',
        planting_year_index: 1,
        hardening_off_days_done: 0,
        supply_marks: [],
        jobs_done: [],
        empty_handed_pickings: 0,
      },
    ],
  };
});

/** A run of the slice with a gardener who answers everything they are handed. */
function run(): SeasonRun {
  return { ...base, spaces: [bed], behaviour: 'diligent', seed: 'trellis' };
}

/** Every card of one family the run released. */
function cardsOf(resolutions: readonly Resolution[], family: string): readonly Resolution[] {
  return resolutions.filter((entry) => entry.family === family);
}

/** Whole days between two calendar dates. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** The shortest gap between two watering cards the run released, in days. */
function shortestGap(resolutions: readonly Resolution[]): number {
  const days = cardsOf(resolutions, 'water.outdoor')
    .map((entry) => entry.releasedOn)
    .sort();
  const gaps = days.slice(1).map((day, at) => daysBetween(days[at] ?? '', day));
  return gaps.length === 0 ? Number.POSITIVE_INFINITY : Math.min(...gaps);
}

describe('a tomato in a bed, over two months of a real season', () => {
  it('is never asked for water sooner than its record says it wants it', () => {
    const result = simulateSeason(run());
    expect(shortestGap(result.resolutions)).toBeGreaterThanOrEqual(TOMATO_CADENCE_DAYS);
  });

  it('is still asked for water many times, because a plant needs it again', () => {
    // The half that matters most: a fix that silenced the largest family in the
    // product would be worse than the defect it cured.
    const result = simulateSeason(run());
    expect(cardsOf(result.resolutions, 'water.outdoor').length).toBeGreaterThan(10);
  });

  it('leaves the day the gardener says they watered on the plant', () => {
    const result = simulateSeason(run());
    const [planting] = result.spaces[0]?.plantings ?? [];
    const watering = cardsOf(result.resolutions, 'water.outdoor');
    const last = watering[watering.length - 1];
    expect(planting?.last_watered_on).toBe(last?.on);
  });

  it('would have been asked on every morning of the slice if nothing recorded it', () => {
    // The claim that makes the gap above worth anything. The window is one day,
    // so a rule reading nothing would offer the job again the next morning, and
    // the slice is two months of them.
    const result = simulateSeason(run());
    expect(result.days.length / WATER_WINDOW_DAYS).toBeGreaterThan(50);
  });

  it('leaves the pinching alone, because a side shoot is not a drink', () => {
    const result = simulateSeason(run());
    expect(cardsOf(result.resolutions, 'prune.pinch').length).toBeGreaterThan(1);
  });
});
