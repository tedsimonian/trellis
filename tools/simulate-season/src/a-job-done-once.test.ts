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
 * A one-time job, walked through a real season with a gardener answering it.
 *
 * The engine's own test proves the validator refuses a settled job. This proves
 * the loop closes: the scripted gardener answers the card, the answer is written
 * on the plant, and the rule reads it on the next morning's pass. Nothing in
 * between is mocked, and the weather is the committed recording.
 *
 * Measured before this existed, over the whole 245 day recording: a cherry
 * tomato walked alone outdoors was handed twenty-six staking cards and answered
 * every one of them Done. The slice below is two months of the same season,
 * which is long enough for a seven-day job to be offered many times over.
 */

/** The season recording, and the garden whose location and container it borrows. */
const RECORDING = '44.98_-93.26_2027-03-01.json';
const SPACE = 'fixtures/minneapolis-raised-bed.yaml';

/** Two months of high summer, when a tomato is standing and wants a stake. */
const FROM = '2027-06-01';
const TO = '2027-08-01';

/** How long the staking job's window is, which is what sets its cadence. */
const SUPPORT_WINDOW_DAYS = 7;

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
        // The first stage a cherry tomato's record asks for a stake at.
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

describe('a stake in a tomato bed, over two months of a real season', () => {
  it('is asked for once and never again', () => {
    const result = simulateSeason(run());
    const staking = cardsOf(result.resolutions, 'support');
    expect(staking).toHaveLength(1);
    expect(staking[0]?.outcome).toBe('completed');
  });

  it('leaves the day the gardener says they did it on the plant', () => {
    const result = simulateSeason(run());
    const [planting] = result.spaces[0]?.plantings ?? [];
    const staking = cardsOf(result.resolutions, 'support')[0];
    expect(planting?.jobs_done).toStrictEqual([{ template_id: 'support.stake', on: staking?.on }]);
  });

  it('would have been asked for many times over if nothing recorded it', () => {
    // The claim that makes the count above worth anything. The window is a week
    // and the slice is two months, so a rule reading nothing would have offered
    // the same job at least eight times.
    const result = simulateSeason(run());
    expect(result.days.length / SUPPORT_WINDOW_DAYS).toBeGreaterThan(8);
  });

  it('leaves a watering alone, because a watering is a new job every time', () => {
    const result = simulateSeason(run());
    expect(cardsOf(result.resolutions, 'water.outdoor').length).toBeGreaterThan(1);
  });
});
