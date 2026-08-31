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
import { isUnderCover, reachesTheGround } from '@trellis/task-engine';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { simulateSeason, type SeasonResult, type SeasonRun } from './simulate.js';

/**
 * A plant raised under cover, for a whole season, until it reaches the ground.
 *
 * Findings 1 and 3 of MVP walkthrough 7. Eleven of the twenty-one records that
 * offer an indoor sowing were raised under cover, given part or all of a
 * fortnight of hardening off that named the day the plant would go in, and then
 * never planted out. The mechanism was a contradiction inside the record: each
 * listed `harden_off` among a stage's actions and gated the stage after it on a
 * look or a count of days, so `stageBeforePlantingOut` found nothing, no rule
 * could offer the move, and the run ended the moment the stage question carried
 * the plant off `seedling`. Courgette is on the four-crop shortlist a
 * Minneapolis gardener is offered in April, so it was on the default path.
 *
 * Every claim below is made over the committed 245-day recording with the real
 * scheduler and a scripted gardener in it, because a stage machine tested on its
 * own proves only that the walk agrees with the test author.
 *
 * **One crop per garden, and a garden per claim.** The simulator's gardener
 * answers a stage question for every plant in the space waiting on the same
 * stage, and a bed of twenty crops measures the volume cap rather than the
 * spine. A garden holding one plant is the only one where the plant that moved
 * and the job that moved it are provably the same plant.
 */

const RECORDING = '44.98_-93.26_2027-03-01.json';
const BED = 'fixtures/minneapolis-raised-bed.yaml';

/** The recording's own first day, which every plant below is chosen on. */
const FIRST_DAY = '2027-03-01';

let base: Omit<SeasonRun, 'behaviour' | 'seed' | 'spaces'>;
let bed: GardenSpace;

/**
 * Every record that raises a plant under cover, derived from the catalogue.
 *
 * Derived rather than typed, so a record that gains or loses the method changes
 * what this measures instead of drifting away from it.
 */
let RAISED_UNDER_COVER: readonly CropRecord[];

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
  RAISED_UNDER_COVER = records.filter((crop) =>
    crop.sowing.propagation_methods.includes('sow_indoor_transplant'),
  );
});

/**
 * The committed bed, holding one plant of one crop.
 *
 * `raised` says whether the seed went into a tray on 1 March or is still to be
 * chosen. Sixteen of the twenty-one records publish a direct sowing beside the
 * tray, and the scripted gardener answers whichever card the engine offers
 * first, so a planting left `planned` measures which route the engine picked
 * rather than what happens on the raised one. A plant that says it was raised
 * under cover is the case the finding is about, and `raised_under_cover` is the
 * gardener's own answer to that question everywhere else in the product.
 *
 * @param crop - The crop the garden holds.
 * @param raised - True to start it under cover on the first day.
 * @returns The space, holding the one plant.
 */
function gardenOfOne(crop: CropRecord, raised: boolean): GardenSpace {
  const container = bed.containers[0];
  if (container === undefined) throw new Error(`${bed.id} holds no container.`);
  const sowingStage = crop.stages[0]?.stage_key ?? 'sown';
  const only: Planting = {
    id: `p-${crop.slug}`,
    container_id: container.id,
    crop_slug: crop.slug,
    quantity: 3,
    source: 'seed',
    status: raised ? 'active' : 'planned',
    current_stage_key: sowingStage,
    stage_entered_on: FIRST_DAY,
    ...(raised ? { started_on: FIRST_DAY, raised_under_cover: true } : {}),
    planting_year_index: 1,
    hardening_off_days_done: 0,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
  return { ...bed, plantings: [only] };
}

/** A whole season in that garden, with the gardener answering everything. */
function seasonOf(crop: CropRecord, raised = true): SeasonResult {
  return simulateSeason({
    ...base,
    spaces: [gardenOfOne(crop, raised)],
    behaviour: 'diligent',
    seed: 'trellis',
  });
}

/** The stage a crop's record says a plant waits at to be planted out. */
function waitingStage(crop: CropRecord): StageKey {
  const at = crop.stages.findIndex(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  );
  return crop.stages[at - 1]?.stage_key ?? 'sown';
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
 * Whether the product could carry a plant of this crop from a tray into an open
 * bed at all.
 *
 * The engine's own judgement rather than a second reading of the record, so a
 * record that gains or loses the figure changes what this measures.
 */
function isWhole(crop: CropRecord): boolean {
  return reachesTheGround(crop, 'outdoor');
}

/** The run every record but two states, which is what `hardening.ts` is shaped for. */
const FORTNIGHT = 14;

/** Whether this record states the fortnight rather than a run too short to schedule. */
function runsAFortnight(crop: CropRecord): boolean {
  return Math.round(crop.sowing.hardening_off_days?.max ?? 0) === FORTNIGHT;
}

describe('a crop the product raises under cover', () => {
  it('is every record that offers an indoor sowing, and each states its planting out', () => {
    // The rule the crop linter now holds. Before 21 August 2026 eleven of these
    // named no planting-out job anywhere in the record.
    expect(RAISED_UNDER_COVER.length).toBe(21);
    for (const crop of RAISED_UNDER_COVER) {
      const gated = crop.stages.some(
        (stage) =>
          stage.entry_condition.kind === 'task_completed' &&
          stage.entry_condition.family === 'transplant',
      );
      const hardened = crop.stages.some((stage) => stage.actions.includes('harden_off'));

      expect([crop.slug, gated, hardened]).toStrictEqual([crop.slug, true, true]);
    }
  });
});

describe('a whole season in an open bed', () => {
  it('plants the crop out and picks from it, for every record that can be moved', () => {
    // The finding itself, measured. Courgette used to take four of its fourteen
    // days of hardening off, stop, and be picked from thirty times while its own
    // record still said it was in a tray.
    for (const crop of RAISED_UNDER_COVER.filter(isWhole)) {
      const result = seasonOf(crop);
      const plant = only(result);

      expect([crop.slug, cardsOf(result, 'transplant')]).toStrictEqual([crop.slug, 1]);
      expect([crop.slug, cardsOf(result, 'harvest') > 0]).toStrictEqual([crop.slug, true]);
      expect([crop.slug, isUnderCover(crop, plant)]).toStrictEqual([crop.slug, false]);
    }
  });

  it('runs the whole fortnight the record states, day by day', () => {
    // Every record that states fourteen days gets fourteen cards. Broccoli and
    // cauliflower state seven, which `hardeningSchedule` refuses as too few for
    // the plants to reach a full day outside at any rate a source publishes, so
    // they are held rather than run and are not part of this claim. That refusal
    // predates this change and is a fact about those two records.
    for (const crop of RAISED_UNDER_COVER.filter(isWhole).filter(runsAFortnight)) {
      const result = seasonOf(crop);

      expect([crop.slug, cardsOf(result, 'harden_off')]).toStrictEqual([crop.slug, FORTNIGHT]);
    }
  });

  it('is standing where its record says a plant waits when the card lands', () => {
    // A planting-out card offered before the plant has got that far settles
    // nothing: answering it asks the stage machine to move a plant that is
    // waiting on a look rather than on this job, so the card is spent and the
    // plant stands still for the rest of the season. Measured on a cabbage on 21
    // August 2026 and held here for every crop the product can move, because
    // twelve more records were given a planting-out gate on the same day.
    for (const crop of RAISED_UNDER_COVER.filter(isWhole)) {
      const result = seasonOf(crop);
      const plant = only(result);
      const waiting = waitingStage(crop);
      const spine = crop.stages.map((stage) => stage.stage_key);

      expect([
        crop.slug,
        spine.indexOf(plant.current_stage_key) > spine.indexOf(waiting),
      ]).toStrictEqual([crop.slug, true]);
    }
  });

  it('names the day the plants go in, and that day really comes', () => {
    // Six of courgette's cards named 14 May and no card ever came. The run's
    // own cards state a projected planting-out date, so the claim is that a
    // planting-out card lands rather than that it lands on a named day: a day
    // of the run missed for weather moves the date, which is what the run is
    // counted for.
    const courgette = RAISED_UNDER_COVER.find((crop) => crop.slug === 'courgette');
    const result = seasonOf(courgette!);
    const named = result.resolutions.filter(
      (entry) => entry.family === 'harden_off' && entry.task.card_body.includes('Planting out on'),
    );
    const plantedOut = result.resolutions.filter((entry) => entry.family === 'transplant');

    expect(named.length).toBeGreaterThan(0);
    expect(plantedOut).toHaveLength(1);
    expect(plantedOut[0]?.outcome).toBe('completed');
  });
});

describe('a crop the product could never move into the ground', () => {
  it('is never offered a sowing under cover, rather than sown and abandoned', () => {
    // Finding 3. Four records mark `sowing.hardening_off_days` low, the outdoor
    // planting-out job cites it, and the validator therefore silences that job:
    // the plants can be raised in an open garden and can never be moved. Sweet
    // pepper used to be sown on 1 March and produce nothing after 30 March.
    //
    // A sowing under cover is a promise the card states out loud, so where the
    // move can never be offered the sowing is not offered either.
    for (const crop of RAISED_UNDER_COVER.filter((row) => !isWhole(row))) {
      const result = seasonOf(crop, false);

      expect([crop.slug, cardsOf(result, 'sow.indoor')]).toStrictEqual([crop.slug, 0]);
      expect([crop.slug, cardsOf(result, 'harden_off')]).toStrictEqual([crop.slug, 0]);
    }
  });

  it('says nothing whatsoever where the tray was the only route', () => {
    // Sweet pepper is the one of the four that publishes no direct sowing, so
    // withholding the tray leaves the product with nothing true to say about
    // growing it in an open bed and it says nothing. That is the same shape kale
    // has, and the plant list is where the gardener is told why; see
    // `shortlist.test.ts` and `sowing-outlook.test.ts`.
    const pepper = RAISED_UNDER_COVER.find((crop) => crop.slug === 'sweet-pepper');
    const result = seasonOf(pepper!, false);

    expect(only(result).status).toBe('planned');
    expect(result.resolutions.filter((entry) => entry.family.startsWith('sow.'))).toHaveLength(0);
  });

  it('keeps the direct sowing where the record states one, and finishes on it', () => {
    // The other three publish a direct sowing beside the tray, so only the tray
    // is refused: a seed sown where it will grow is already in the ground and
    // needs no hardening off at all. Cauliflower is the one of the three whose
    // outdoor window this climate leaves open.
    const cauliflower = RAISED_UNDER_COVER.find((crop) => crop.slug === 'cauliflower');
    const result = seasonOf(cauliflower!, false);

    expect(cardsOf(result, 'sow.direct')).toBe(1);
    expect(cardsOf(result, 'harvest')).toBeGreaterThan(0);
  });
});
