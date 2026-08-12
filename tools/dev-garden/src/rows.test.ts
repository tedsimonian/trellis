import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Planting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { plantingColumns, propagationMethodFor } from './rows.js';

/**
 * The two derivations this loader makes, which are the only two values in it
 * that a fixture does not state outright.
 */

/** A crop whose curated record lists two ways of starting it, indoors first. */
const TWO_METHODS = {
  slug: 'basil',
  sowing: { propagation_methods: ['sow_indoor_transplant', 'direct_sow'] },
} as unknown as CropRecord;

/** A crop that is only ever sown where it stands. */
const DIRECT_ONLY = {
  slug: 'radish',
  sowing: { propagation_methods: ['direct_sow'] },
} as unknown as CropRecord;

function planting(overrides: Partial<Planting> = {}): Planting {
  return {
    id: 'planting-1',
    container_id: 'container-1',
    crop_slug: 'radish',
    quantity: 40,
    source: 'seed',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: '2026-08-02',
    started_on: '2026-07-26',
    planting_year_index: 1,
    supply_marks: [],
    hardening_off_days_done: 0,
    ...overrides,
  };
}

describe('propagationMethodFor', () => {
  it('takes the crop own first method for a sown planting', () => {
    expect(propagationMethodFor(planting(), DIRECT_ONLY)).toBe('direct_sow');
    expect(propagationMethodFor(planting(), TWO_METHODS)).toBe('sow_indoor_transplant');
  });

  it('says a bought plant was bought, whatever the record lists', () => {
    expect(propagationMethodFor(planting({ source: 'seedling' }), DIRECT_ONLY)).toBe(
      'seedling_purchase',
    );
  });

  it('refuses a record that lists no method at all', () => {
    const silent = {
      slug: 'nothing',
      sowing: { propagation_methods: [] },
    } as unknown as CropRecord;
    expect(() => propagationMethodFor(planting(), silent)).toThrow(/no propagation method/);
  });
});

describe('plantingColumns', () => {
  it('dates a planting at midday, so its calendar day survives any timezone', () => {
    const columns = plantingColumns(planting(), DIRECT_ONLY, 1);
    expect(columns.started_at).toBe('2026-07-26T12:00:00Z');
    expect(columns.stage_entered_at).toBe('2026-08-02T12:00:00Z');
  });

  it('leaves an unsown planting with no start date', () => {
    const planned = planting({ status: 'planned' });
    // A planned planting has no `started_on`, which is a null column and not a
    // guessed one.
    const columns = plantingColumns({ ...planned, started_on: undefined }, DIRECT_ONLY, 1);
    expect(columns.started_at).toBeNull();
  });

  it('records the version the project published, not the record own', () => {
    expect(plantingColumns(planting(), DIRECT_ONLY, 3).crop_version).toBe(3);
  });
});
