import type { Planting, PlantingStatus, StageKey } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { growthStageOf, isFullGrown } from './stage';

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

describe('growthStageOf', () => {
  it('draws nothing for a planting the gardener has only chosen', () => {
    expect(growthStageOf(plantingOf('planned', 'sown'))).toBeNull();
  });

  it('draws every terminal status the same way', () => {
    for (const status of ['harvested', 'failed', 'removed'] as const) {
      expect(growthStageOf(plantingOf(status, 'harvest'))).toBe('spent');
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
      expect(growthStageOf(plantingOf('active', key as StageKey))).toBe(stage);
    }
  });
});

describe('isFullGrown', () => {
  it('overflows the cell only at ready, which is what closes a canopy', () => {
    expect(isFullGrown('ready')).toBe(true);
    for (const stage of ['sown', 'seedling', 'growing', 'spent'] as const) {
      expect(isFullGrown(stage)).toBe(false);
    }
  });
});
