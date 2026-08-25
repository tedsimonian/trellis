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
import { settledSpace } from '@trellis/task-engine';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { simulateSeason, type SeasonResult, type SeasonRun } from './simulate.js';

/**
 * An ending is a fact about a day, measured over a whole recorded season.
 *
 * A plant killed by the first autumn frost died at the stage it had reached that
 * night. Until 25 August 2026 `settledSpace` walked a plant to the day being
 * asked about and only then ended it, so the ending was read off a stage the
 * plant reached after it was already dead.
 *
 * **This walker never had the fault, and that is the finding rather than the
 * claim.** The simulator folds its garden forward, one day at a time, from a day
 * before the frost: `spaces = spaces.map(settledSpace)` in `simulate.ts` keeps
 * what the day before left, so it always met the frost day in its proper place
 * and always ended the plant at the stage it really held. What was broken is
 * every reading that does not step through that day, which is the phone opened
 * after a winter away and the plan rebuilt on the morning the gardener came
 * back.
 *
 * So what is measured here is that the two agree: the garden this walk leaves
 * and the garden a phone reads by jumping straight to the same day have to be
 * one garden. Before the fix they were two, and the walk was the right one.
 */

const RECORDING = '44.98_-93.26_2027-03-01.json';
const BED = 'fixtures/minneapolis-raised-bed.yaml';

/** The recording's own first day. */
const FIRST_DAY = '2027-03-01';

/** The last day of the committed recording, which the run walks to. */
const LAST_DAY = '2027-10-31';

/**
 * The crop, which is the only one this can be measured on.
 *
 * Basil is the one curated record whose picking stage is entered by time alone,
 * so it is the one crop whose ending can change status after the plant is dead.
 * Every other harvest stage waits on somebody looking or on a job being
 * answered, and nobody answers anything for a plant the frost has taken.
 */
const CROP = 'basil';

/**
 * The day the plant enters `vegetative`, chosen so its picking stage never opens.
 *
 * The record enters `harvest` 42 days later, which is 27 October: thirteen days
 * after the 14 October frost that ends the plant and four days before the
 * recording stops. So the run walks through both the ending and the day the
 * calendar alone would have moved a dead plant, which is the whole point of
 * measuring it over a season rather than over a pair of days.
 */
const VEGETATIVE_ON = '2027-09-15';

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
 * The committed bed holding one basil the frost catches before it is picked from.
 *
 * Standing at `vegetative`, which is the last stage anybody can reach without
 * the gardener: the two stages before it are entered by looking at the plant and
 * the one after it by time alone. So the scripted gardener cannot move this
 * plant however diligently it answers, and the only thing that can change what
 * the garden says about it is the calendar.
 *
 * @returns The space, holding the one plant.
 */
function gardenOfOneLateBasil(): GardenSpace {
  const container = bed.containers[0];
  if (container === undefined) throw new Error(`${bed.id} holds no container.`);
  const only: Planting = {
    id: `p-${CROP}`,
    container_id: container.id,
    crop_slug: CROP,
    quantity: 2,
    source: 'seed',
    status: 'active',
    raised_under_cover: false,
    current_stage_key: 'vegetative',
    stage_entered_on: VEGETATIVE_ON,
    started_on: '2027-08-01',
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
    spaces: [gardenOfOneLateBasil()],
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

/** How one plant reads, as the status and the stage together. */
function reads(planting: Planting | undefined): string {
  return `${planting?.status} at ${planting?.current_stage_key}`;
}

/** The one plant a finished run left behind. */
function only(result: SeasonResult): Planting | undefined {
  return result.spaces.flatMap((space) => space.plantings)[0];
}

describe('a season the frost ended a plant in', () => {
  it('leaves the plant at the stage it died at, having walked every day of it', () => {
    const result = season();

    expect(result.days.at(-1)).toBe(LAST_DAY);
    // Not `harvested at harvest`, which is where the last four days of the
    // recording would carry it if a dead plant went on growing.
    expect(reads(only(result))).toBe('failed at vegetative');
  });

  it('reaches the same garden as a phone that jumped straight to the last day', () => {
    const walked = only(season());
    const jumped = settledSpace(
      gardenOfOneLateBasil(),
      base.crops,
      base.climate,
      LAST_DAY,
    ).plantings[0];

    // The one claim. The scripted gardener cannot move this plant, so the two
    // readings differ only in how many days each stepped through to get there,
    // and a garden that depends on that is two gardens.
    expect(reads(jumped)).toBe(reads(walked));
  });

  it('asks the gardener nothing more about it once its season has stopped', () => {
    const result = season();
    const frostDay = '2027-10-14';

    const after = result.resolutions.filter((entry) => entry.releasedOn > frostDay);
    expect(after).toStrictEqual([]);
  });
});
