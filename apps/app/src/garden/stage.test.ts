import type { Planting, PlantingStatus, StageKey } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { drawnStateOf, isFullGrown, isInTheGround } from './stage';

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
