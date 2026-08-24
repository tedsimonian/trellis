import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  defaultUnitPreferences,
  forecastSchema,
  type GardenSpace,
  type Planting,
  type StageKey,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { simulateSeason, type SeasonResult, type SeasonRun } from './simulate.js';

/**
 * A crop that can be sown where it will grow, sown where it will grow, for a
 * whole season.
 *
 * Pull request 212 stopped offering hardening off and planting out to a plant
 * that had been standing in the bed since it was sown, which was right, and it
 * named what that exposed. Four of the thirty-five curated records publish
 * `direct_sow` beside `sow_indoor_transplant` and gate `vegetative` on a
 * completed `transplant`: basil, broccoli, cabbage and cauliflower. A plant sown
 * in place is never transplanted, so that gate could never be met, and the plant
 * stood at `seedling` from the day it germinated to the end of the season. It
 * was watered at the seedling rate rather than its own, it was never protected,
 * and nobody was ever told to pick it.
 *
 * Those four records now carry `entry_condition_direct_sown` on that stage, and
 * `wasRaisedUnderCover` is what chooses between the two conditions. Every claim
 * below is made over the committed recording with the real scheduler and a
 * scripted gardener in it, because a stage machine tested on its own proves only
 * that the walk agrees with the test author.
 *
 * **One crop per garden, and a garden per claim.** The simulator's gardener
 * answers a stage question for every plant in the space that is waiting on the
 * same stage, which is honest for a bed of one crop and generous for a bed of
 * four. A garden holding one plant is the only one where the question asked and
 * the plant that moved are provably the same plant.
 */

/** The season recording, and the two committed gardens the plants stand in. */
const RECORDING = '44.98_-93.26_2027-03-01.json';
const BED = 'fixtures/minneapolis-raised-bed.yaml';
const GREENHOUSE = 'fixtures/minneapolis-greenhouse.yaml';

/** The recording's own first day, which every plant below starts standing on. */
const FIRST_DAY = '2027-03-01';

let base: Omit<SeasonRun, 'behaviour' | 'seed' | 'spaces'>;
let bed: GardenSpace;
let greenhouse: GardenSpace;

/**
 * The records that publish both routes and gate a stage on a planting-out job.
 *
 * Derived from the catalogue rather than typed, so a record that gains or loses
 * either half changes what this measures instead of drifting away from it.
 */
let BOTH_ROUTES: readonly CropRecord[];

beforeAll(async () => {
  bed = await loadSpaceFile(BED);
  greenhouse = await loadSpaceFile(GREENHOUSE);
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
  BOTH_ROUTES = records.filter(
    (crop) => crop.sowing.propagation_methods.includes('direct_sow') && waitingIndex(crop) > 0,
  );
});

/** Where the stage entered by a planting-out job sits, or -1 where there is none. */
function waitingIndex(crop: CropRecord): number {
  return crop.stages.findIndex(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  );
}

/** The stage a crop's record says a plant waits at to be planted out. */
function waitingStage(crop: CropRecord): StageKey {
  return crop.stages[waitingIndex(crop) - 1]?.stage_key ?? 'sown';
}

/** Where one stage sits on a crop's own spine, or -1 where the record lost it. */
function positionOf(crop: CropRecord, stageKey: StageKey): number {
  return crop.stages.findIndex((stage) => stage.stage_key === stageKey);
}

/**
 * The question the record puts to a plant that was sown where it will grow, or
 * empty where the second condition is a stretch of time rather than a look.
 *
 * Both kinds are real. Nine of the sixteen records ask the gardener what the
 * plant looks like and seven count days from the stage before, so a claim about
 * the question asks only the nine that have one; the claim that no raised work
 * is offered is made of all sixteen.
 */
function directSownPrompt(crop: CropRecord): string {
  const condition = crop.stages[waitingIndex(crop)]?.entry_condition_direct_sown;
  return condition?.kind === 'user_observation' ? condition.prompt : '';
}

/** The records above whose second condition is a question rather than a count. */
function askedRoutes(): readonly CropRecord[] {
  return BOTH_ROUTES.filter((crop) => directSownPrompt(crop).length > 0);
}

/**
 * One garden holding one plant, standing where a raised plant waits.
 *
 * The committed garden's own container, because what a plant may be grown in is
 * a property of the container rather than something to invent here.
 *
 * @param space - The committed garden the plant goes into.
 * @param crop - The crop being grown.
 * @param raisedUnderCover - What the planting says about how it was started.
 * @returns The space, holding the one plant.
 */
function gardenOfOne(
  space: GardenSpace,
  crop: CropRecord,
  raisedUnderCover: boolean | undefined,
): GardenSpace {
  const container = space.containers[0];
  if (container === undefined) throw new Error(`${space.id} holds no container.`);
  const only: Planting = {
    id: `p-${crop.slug}`,
    container_id: container.id,
    crop_slug: crop.slug,
    quantity: 3,
    source: 'seed',
    status: 'active',
    current_stage_key: waitingStage(crop),
    stage_entered_on: FIRST_DAY,
    started_on: FIRST_DAY,
    planting_year_index: 1,
    hardening_off_days_done: 0,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
    raised_under_cover: raisedUnderCover,
  };
  return { ...space, plantings: [only] };
}

/** A whole season in one garden, with the gardener answering everything. */
function seasonIn(space: GardenSpace): SeasonResult {
  return simulateSeason({ ...base, spaces: [space], behaviour: 'diligent', seed: 'trellis' });
}

/** Where the one plant in a finished run ended up, on its own spine. */
function reached(result: SeasonResult, crop: CropRecord): number {
  const only = result.spaces.flatMap((space) => space.plantings)[0];
  return only === undefined ? -1 : positionOf(crop, only.current_stage_key);
}

describe('a crop that names both routes', () => {
  it('is the sixteen the catalogue names, and no others', () => {
    // Four when this was written, and twelve more on 21 August 2026: finding 1
    // of MVP walkthrough 7 found eleven records that hardened a plant off and
    // then gated its next stage on a look or a count of days, so the run had
    // nothing to lead to, and a twelfth that stated a hardening-off period no
    // stage asked for. Every one of the twelve publishes both routes, so every
    // one of them needed the second condition this file is about.
    expect(BOTH_ROUTES.map((crop) => crop.slug)).toStrictEqual([
      'basil',
      'broccoli',
      'cabbage',
      'calendula',
      'cantaloupe',
      'cauliflower',
      'cosmos',
      'courgette',
      'cucumber',
      'marigold',
      'mustard',
      'nasturtium',
      'squash',
      'sunflower',
      'watermelon',
      'zinnia',
    ]);
  });

  it('carries a second condition on the one stage a plant sown in place cannot reach', () => {
    for (const crop of BOTH_ROUTES) {
      const gated = crop.stages.filter(
        (stage) =>
          stage.entry_condition.kind === 'task_completed' &&
          stage.entry_condition.family === 'transplant',
      );
      const alternative = crop.stages[waitingIndex(crop)]?.entry_condition_direct_sown;

      expect([crop.slug, gated.length]).toStrictEqual([crop.slug, 1]);
      expect([crop.slug, alternative?.kind ?? 'missing']).not.toStrictEqual([crop.slug, 'missing']);
    }
  });
});

describe('sown where it will grow', () => {
  it('walks past the stage the planting-out job used to gate, and goes on', () => {
    // The fault itself, measured. Before the second condition existed each of
    // these four ended the season standing exactly where it started, because the
    // only thing that could move it was a job it would never be offered.
    for (const crop of BOTH_ROUTES) {
      const result = seasonIn(gardenOfOne(bed, crop, false));
      expect([crop.slug, reached(result, crop) > waitingIndex(crop)]).toStrictEqual([
        crop.slug,
        true,
      ]);
    }
  });

  it('is never told to plant it out or to harden it off', () => {
    for (const crop of BOTH_ROUTES) {
      const result = seasonIn(gardenOfOne(bed, crop, false));
      const raisedWork = result.resolutions.filter(
        (entry) => entry.family === 'transplant' || entry.family === 'harden_off',
      );

      expect([crop.slug, raisedWork.length]).toStrictEqual([crop.slug, 0]);
    }
  });

  it('is asked the record s own question, where the second condition is one', () => {
    for (const crop of askedRoutes()) {
      const result = seasonIn(gardenOfOne(bed, crop, false));
      const asked = result.resolutions.filter((entry) =>
        entry.task.card_body.includes(directSownPrompt(crop)),
      );

      expect([crop.slug, asked.length]).toStrictEqual([crop.slug, 1]);
    }
  });

  it('reaches the work the stage it crossed asks for', () => {
    // Crossing the stage is only worth having because of what stands on the far
    // side of it. Every one of the four carries `harvest` on a stage a plant
    // stalled at `seedling` could never reach, so a harvest job in the run is the
    // product telling somebody to pick the thing they grew.
    for (const crop of BOTH_ROUTES) {
      const result = seasonIn(gardenOfOne(bed, crop, false));
      const picked = result.resolutions.filter((entry) => entry.family === 'harvest');

      expect([crop.slug, picked.length > 0]).toStrictEqual([crop.slug, true]);
    }
  });
});

describe('raised under cover', () => {
  it('is unchanged: it waits for the planting-out job and moves on that', () => {
    // Under glass rather than in the open bed, because cauliflower marks
    // `sowing.hardening_off_days` low confidence and the outdoor planting-out
    // template cites it, so the validator silences that job for it in the open.
    // That silence is the confidence gate working and it is a fact about the
    // curated record rather than about this change.
    for (const crop of BOTH_ROUTES) {
      const result = seasonIn(gardenOfOne(greenhouse, crop, true));
      const plantedOut = result.resolutions.filter((entry) => entry.family === 'transplant');

      expect([crop.slug, plantedOut.length]).toStrictEqual([crop.slug, 1]);
      expect([crop.slug, reached(result, crop) >= waitingIndex(crop)]).toStrictEqual([
        crop.slug,
        true,
      ]);
    }
  });

  it('is never asked the question the second condition carries', () => {
    for (const crop of askedRoutes()) {
      const result = seasonIn(gardenOfOne(greenhouse, crop, true));
      const asked = result.resolutions.filter((entry) =>
        entry.task.card_body.includes(directSownPrompt(crop)),
      );

      expect([crop.slug, asked.length]).toStrictEqual([crop.slug, 0]);
    }
  });
});

describe('a planting that has never said', () => {
  it('is read as standing where it was sown, which is the record s own fallback', () => {
    // Absent is a genuine third answer and it means nobody has said. A crop that
    // publishes `direct_sow` could have gone either way, so the engine reads it
    // as standing in the bed, which is the reading every row written before
    // `plantings.raised_under_cover` existed already had. It lands on the same
    // walk as the first garden above, and it is measured separately because one
    // `?? true` would make the two disagree.
    for (const crop of BOTH_ROUTES) {
      const result = seasonIn(gardenOfOne(bed, crop, undefined));
      const raisedWork = result.resolutions.filter(
        (entry) => entry.family === 'transplant' || entry.family === 'harden_off',
      );

      expect([crop.slug, reached(result, crop) > waitingIndex(crop)]).toStrictEqual([
        crop.slug,
        true,
      ]);
      expect([crop.slug, raisedWork.length]).toStrictEqual([crop.slug, 0]);
    }
  });
});
