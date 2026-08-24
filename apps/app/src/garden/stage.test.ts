import type { Planting, PlantingStatus, StageKey } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { drawnStateOf, growthShareOf, isFullGrown, isInTheGround } from './stage';

/** A planting with only the two fields the drawn stage is read from. */
function plantingOf(status: PlantingStatus, stage: StageKey): Planting {
  return {
    id: 'planting',
    container_id: 'container',
    crop_slug: 'radish',
    quantity: 1,
    source: 'seed',
    status,
    current_stage_key: stage,
    stage_entered_on: '2027-04-14',
    hardening_off_days_done: 0,
    planting_year_index: 1,
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

describe('drawnStateOf', () => {
  it('draws a planting the gardener has only chosen as a site, never as a plant', () => {
    const state = drawnStateOf(plantingOf('planned', 'sown'));
    expect(state).toBe('planned');
    expect(isInTheGround(state)).toBe(false);
  });

  it('never confuses a chosen planting with a sown one, whatever stage it carries', () => {
    for (const key of ['sown', 'germinated', 'vegetative', 'harvest'] as const) {
      expect(drawnStateOf(plantingOf('planned', key))).toBe('planned');
    }
  });

  it('draws every terminal status the same way', () => {
    for (const status of ['harvested', 'failed', 'removed'] as const) {
      expect(drawnStateOf(plantingOf(status, 'harvest'))).toBe('spent');
    }
  });

  it('folds the eleven-key spine onto the five stages a drawing can tell apart', () => {
    const expected: Readonly<Record<StageKey, string>> = {
      sown: 'sown',
      germinated: 'seedling',
      seedling: 'seedling',
      vegetative: 'growing',
      flowering: 'growing',
      fruiting: 'ready',
      harvest: 'ready',
      senescence: 'spent',
      establishment: 'seedling',
      dormant: 'spent',
      bud_break: 'growing',
    };
    for (const [key, stage] of Object.entries(expected)) {
      expect(drawnStateOf(plantingOf('active', key as StageKey))).toBe(stage);
    }
  });
});

describe('isFullGrown', () => {
  it('overflows the cell only at ready, which is what closes a canopy', () => {
    expect(isFullGrown('ready')).toBe(true);
    for (const state of ['planned', 'sown', 'seedling', 'growing', 'spent'] as const) {
      expect(isFullGrown(state)).toBe(false);
    }
  });
});

describe('isInTheGround', () => {
  it('counts every growth stage and nothing that is only chosen', () => {
    expect(isInTheGround('planned')).toBe(false);
    for (const state of ['sown', 'seedling', 'growing', 'ready', 'spent'] as const) {
      expect(isInTheGround(state)).toBe(true);
    }
  });
});

/** Radish's own spine, which is the shortest a curated record publishes. */
const RADISH_SPINE: readonly StageKey[] = [
  'sown',
  'germinated',
  'seedling',
  'vegetative',
  'harvest',
];

/** A tomato's, which carries two stages radish does not. */
const TOMATO_SPINE: readonly StageKey[] = [
  'sown',
  'germinated',
  'seedling',
  'vegetative',
  'flowering',
  'fruiting',
  'harvest',
];

describe('growthShareOf', () => {
  it("climbs a rung for every climbing stage of the crop's own spine", () => {
    const shares = (['sown', 'germinated', 'seedling', 'vegetative'] as const).map((key) =>
      growthShareOf(plantingOf('active', key), RADISH_SPINE),
    );

    expect(shares).toStrictEqual([0, 1 / 3, 2 / 3, 1]);
  });

  it('takes the share against the spine it was given, not against a fixed ladder', () => {
    // The same stage on two crops is a different share, because the two plants
    // have a different number of stages left to climb.
    expect(growthShareOf(plantingOf('active', 'seedling'), TOMATO_SPINE)).toBe(2 / 4);
    expect(growthShareOf(plantingOf('active', 'seedling'), RADISH_SPINE)).toBe(2 / 3);
  });

  it('puts a spent plant at the bottom, because the gap it left is the fact', () => {
    for (const status of ['harvested', 'failed', 'removed'] as const) {
      expect(growthShareOf(plantingOf(status, 'harvest'), RADISH_SPINE)).toBe(0);
    }
  });

  it('stands a planting site on the rung the seed that replaces it will take', () => {
    // So the picture does not jump on the morning the gardener sows it.
    expect(growthShareOf(plantingOf('planned', 'sown'), RADISH_SPINE)).toBe(
      growthShareOf(plantingOf('active', 'sown'), RADISH_SPINE),
    );
  });

  it('puts a plant at its full size at the top, whichever stage got it there', () => {
    expect(growthShareOf(plantingOf('active', 'harvest'), RADISH_SPINE)).toBe(1);
    expect(growthShareOf(plantingOf('active', 'fruiting'), TOMATO_SPINE)).toBe(1);
  });

  it('invents no position on a spine that does not carry the stage', () => {
    expect(growthShareOf(plantingOf('active', 'flowering'), RADISH_SPINE)).toBe(1);
  });
});
