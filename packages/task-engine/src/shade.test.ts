import { describe, expect, it } from 'vitest';

import { plantingAfterShading, shadeStandingUntil } from './shade.js';
import { planting } from './fixtures.test-helper.js';

/**
 * The shade over a bed, which is what the heat interrupt reads before it asks
 * for another one.
 */

const RADISH = planting({ id: 'radish', crop_slug: 'radish' });

describe('a plant after the gardener shaded it', () => {
  it('carries the day the shade is standing until', () => {
    expect(plantingAfterShading(RADISH, 'heat.protect', '2027-06-22').shade_up_until).toBe(
      '2027-06-22',
    );
  });

  it('is handed back untouched by a job of any other family', () => {
    // Every fold in the product runs every answer through this, so a picking or
    // a watering has to come back as the same object rather than as a copy.
    expect(plantingAfterShading(RADISH, 'water.outdoor', '2027-06-22')).toBe(RADISH);
    expect(plantingAfterShading(RADISH, 'harvest', '2027-06-22')).toBe(RADISH);
  });

  it('is handed back untouched by a frost cover, which comes off at dawn', () => {
    expect(plantingAfterShading(RADISH, 'frost.protect', '2027-06-22')).toBe(RADISH);
  });

  it('keeps the furthest day, so a replayed answer log lands on one day', () => {
    const first = plantingAfterShading(RADISH, 'heat.protect', '2027-06-22');
    const backwards = plantingAfterShading(first, 'heat.protect', '2027-06-18');

    expect(backwards).toBe(first);
    expect(plantingAfterShading(first, 'heat.protect', '2027-06-25').shade_up_until).toBe(
      '2027-06-25',
    );
  });
});

describe('the shade over a group of plants', () => {
  it('is nothing where none of them is shaded', () => {
    expect(shadeStandingUntil([RADISH])).toBeNull();
  });

  it('is the furthest day any of them carries, because the cloth is one sheet', () => {
    const group = [
      RADISH,
      planting({ id: 'later', crop_slug: 'radish', shade_up_until: '2027-06-25' }),
      planting({ id: 'earlier', crop_slug: 'radish', shade_up_until: '2027-06-20' }),
    ];

    expect(shadeStandingUntil(group)).toBe('2027-06-25');
  });

  it('covers a batch sown under a cloth that was already up', () => {
    // Nothing writes to the new planting, and it does not have to: the day is
    // read across the group, so a sowing made under the cloth is under it.
    const group = [
      planting({ id: 'sown-first', crop_slug: 'radish', shade_up_until: '2027-06-25' }),
      planting({ id: 'sown-under-it', crop_slug: 'radish' }),
    ];

    expect(shadeStandingUntil(group)).toBe('2027-06-25');
  });
});
