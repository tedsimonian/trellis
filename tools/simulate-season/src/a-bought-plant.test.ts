import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  defaultUnitPreferences,
  forecastSchema,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { simulateSeason, type SeasonResult, type SeasonRun } from './simulate.js';

/**
 * A plant the gardener actually went out and bought, for a whole season.
 *
 * The third silence named in the investigation of 21 August 2026, and the worst
 * of the three because nothing anywhere reported it: the engine generated
 * nothing, held nothing and refused nothing. A bought courgette was handed one
 * card, the gardener answered it Done, and then heard nothing at all for 223
 * days while the Garden tab went on drawing a planting site.
 *
 * The cause was that no route existed. Both sowing rules are gated on
 * `planting.source === 'seed'`, so a plant somebody else raised is offered no
 * sowing job; the sowing bridge is the only thing that carried a planting out of
 * `planned`; and `harden_off` and `transplant`, which are the two families
 * `FAMILIES_FUNDED_BY_SUPPLY` says a bought plant pays for, are both gated on
 * `active`. So the acquisition job was dated against the day the hardening-off
 * run opens, expressly so the plant would be home in time for it, and the run it
 * was dated for could never begin.
 *
 * `plantingAfterAcquiring` is the route: getting the plants is what starts them.
 * This is the claim measured over a real season with the real scheduler in it,
 * because a bridge tested on its own proves only that the fold agrees with the
 * test author. `packages/task-engine/src/supply.test.ts` is the rule on its own
 * and `apps/app/src/season/stocked.test.ts` is the same answer on the phone.
 *
 * **One crop in one garden**, for the reason `raised-spine.test.ts` gives: a bed
 * of many crops measures the volume cap rather than the plant, and a garden
 * holding one plant is the only one where the plant that moved and the job that
 * moved it are provably the same plant.
 */

const RECORDING = '44.98_-93.26_2027-03-01.json';
const BED = 'fixtures/minneapolis-raised-bed.yaml';

/** The recording's own first day, which the plant is chosen on. */
const FIRST_DAY = '2027-03-01';

/** How long the committed recording is, which is the season every count is over. */
const SEASON_DAYS = 245;

/**
 * The crop, which is the one the fixture the fault was measured on holds.
 *
 * `data/fixtures/minneapolis-bought-plants.yaml` is the gardener who started at
 * a garden centre, and its courgette is the plant that was chosen and never
 * acknowledged again.
 */
const CROP = 'courgette';

/**
 * The longest run of days the bought plant heard nothing, before the route
 * existed.
 *
 * Measured on the fixture on 21 August 2026: one card on 22 March and then
 * nothing at all through 31 October. It is here as the thing this test refuses
 * rather than as a threshold to tune, so a silence anywhere near it is a
 * regression whatever else the counts say.
 */
const SILENCE_BEFORE_THE_ROUTE_EXISTED = 223;

let base: Omit<SeasonRun, 'behaviour' | 'seed' | 'spaces'>;
let bed: GardenSpace;

beforeAll(async () => {
  bed = await loadSpaceFile(BED);
  const records = await loadValidatedCrops();
  const { cell } = await loadGuardedCell(bed, FIRST_DAY);
  const recording = forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, RECORDING), 'utf8')),
  );

  base = {
    crops: indexCropsBySlug(records),
    climate: cell,
    recording,
    units: defaultUnitPreferences(bed.location.country),
    timeBudget: null,
  };
});

/**
 * The committed bed, holding one plant the gardener has chosen and not collected.
 *
 * Exactly the shape `garden/add-planting.ts` writes for a pick whose sowing route
 * is shut, which is how a real gardener reaches this: `sourceForPick` answers
 * `seedling` for anybody who comes home from a garden centre with the season too
 * far along to sow, and `startingStageFor` parks the planting at `seedling`.
 *
 * @returns The space, holding the one bought plant.
 */
function gardenOfOneBoughtPlant(): GardenSpace {
  const container = bed.containers[0];
  if (container === undefined) throw new Error(`${bed.id} holds no container.`);
  const only: Planting = {
    id: `p-${CROP}`,
    container_id: container.id,
    crop_slug: CROP,
    quantity: 2,
    source: 'seedling',
    status: 'planned',
    current_stage_key: 'seedling',
    stage_entered_on: FIRST_DAY,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
  return { ...bed, plantings: [only] };
}

/** A whole season in that garden, with the gardener answering everything. */
function season(): SeasonResult {
  return simulateSeason({
    ...base,
    spaces: [gardenOfOneBoughtPlant()],
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

/** How many cards of one family a run handed over. */
function cardsOf(result: SeasonResult, family: string): number {
  return result.resolutions.filter((entry) => entry.family === family).length;
}

/** The one plant a finished run left behind. */
function only(result: SeasonResult): Planting {
  const plant = result.spaces.flatMap((space) => space.plantings)[0];
  if (plant === undefined) throw new Error('The run lost its planting.');
  return plant;
}

/**
 * The longest run of days the gardener was handed nothing about the plant.
 *
 * Counted across the whole season and not only between two cards, so the tail
 * after the last card counts as silence: a plant that is spoken to in March and
 * never again is exactly the fault this measures, and a gap read only between
 * pairs of cards would score that season zero.
 *
 * @param result - The season as it was walked.
 * @returns The silence, in days.
 */
function longestSilence(result: SeasonResult): number {
  const spoken = new Set(result.resolutions.map((entry) => entry.releasedOn));
  let longest = 0;
  let running = 0;
  for (const day of result.days) {
    running = spoken.has(day) ? 0 : running + 1;
    longest = Math.max(longest, running);
  }
  return longest;
}

describe('a plant the gardener bought rather than sowed', () => {
  it('is asked for once, and getting it is what puts it in the garden', () => {
    // The route itself. The acquisition job is the only card a bought plant is
    // offered before it is growing, so if answering it does not start the plant
    // then nothing in a whole season can.
    const result = season();

    expect(cardsOf(result, 'acquire')).toBe(1);
    expect(only(result).status).not.toBe('planned');
    expect(only(result).started_on).toBeDefined();
  });

  it('is hardened off and planted out, which is what the acquisition was dated for', () => {
    // `plantNeeds` dates the job against the day the hardening-off run opens
    // rather than the day the plant goes in the ground, expressly so nobody buys
    // a plant and sets it straight out. Both families are gated on `active`.
    const result = season();

    expect(cardsOf(result, 'harden_off')).toBeGreaterThan(0);
    expect(cardsOf(result, 'transplant')).toBe(1);
  });

  it('is picked from before the season ends', () => {
    expect(cardsOf(season(), 'harvest')).toBeGreaterThan(0);
  });

  it('is never left in the silence it used to sit in', () => {
    // The 223 days, as the thing this refuses. Half a season is well beyond any
    // honest quiet spell in a garden that is growing, so the bar is set there
    // rather than at a figure tuned to today's counts.
    const result = season();

    expect(result.days.length).toBe(SEASON_DAYS);
    expect(longestSilence(result)).toBeLessThan(SILENCE_BEFORE_THE_ROUTE_EXISTED / 2);
  });
});
