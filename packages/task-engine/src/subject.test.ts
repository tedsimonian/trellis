import { describe, expect, it } from 'vitest';

import { coverGroupKey, jobSubjectKey, plantingsUnderOneCover } from './subject.js';
import { outdoorSpaceNamed, planting } from './fixtures.test-helper.js';

/**
 * Which plants one job speaks for.
 *
 * The forward reading is proved in `generate.test.ts`, where the rule raises one
 * card for a bed. This is the backward reading, which is what the validator asks
 * when it decides whether a card it is judging is already open.
 */

const BED = 'bed';
const POT = 'pot';

/** Two sowings of one crop in one bed, a third in a pot, and another crop beside them. */
function garden() {
  return outdoorSpaceNamed('space-test', [
    planting({ id: 'radish-april', crop_slug: 'radish', container_id: BED }),
    planting({ id: 'radish-may', crop_slug: 'radish', container_id: BED }),
    planting({ id: 'radish-pot', crop_slug: 'radish', container_id: POT }),
    planting({ id: 'basil', crop_slug: 'basil', container_id: BED }),
  ]);
}

describe('the key plants under one cover share', () => {
  it('is the container and the crop together', () => {
    const [april, may, pot, basil] = garden().plantings;

    expect(coverGroupKey(april!)).toBe(coverGroupKey(may!));
    expect(coverGroupKey(april!)).not.toBe(coverGroupKey(pot!));
    expect(coverGroupKey(april!)).not.toBe(coverGroupKey(basil!));
  });
});

describe('what one job is about', () => {
  it('is the plant for a family that speaks for one plant', () => {
    const space = garden();

    expect(jobSubjectKey(space, 'radish-april', 'water.outdoor')).toBe('radish-april');
    expect(jobSubjectKey(space, 'radish-may', 'water.outdoor')).toBe('radish-may');
  });

  it('is the crop in the container for the two weather interrupts', () => {
    const space = garden();

    for (const family of ['heat.protect', 'frost.protect'] as const) {
      expect(jobSubjectKey(space, 'radish-april', family)).toBe(
        jobSubjectKey(space, 'radish-may', family),
      );
      expect(jobSubjectKey(space, 'radish-april', family)).not.toBe(
        jobSubjectKey(space, 'radish-pot', family),
      );
    }
  });

  it('is the space where the job names no plant at all', () => {
    const space = garden();

    expect(jobSubjectKey(space, null, 'observe.confirm')).toBe(space.id);
  });

  it('falls back to the plant where the space no longer holds it', () => {
    // A candidate about a plant this space does not have is refused by the
    // entity check rather than here, so this answers without inventing a group.
    expect(jobSubjectKey(garden(), 'gone', 'heat.protect')).toBe('gone');
  });
});

describe('every plant one cover job speaks for', () => {
  it('is every plant of that crop in that container', () => {
    const covered = plantingsUnderOneCover(garden(), 'radish-april').map((one) => one.id);

    expect(covered).toEqual(['radish-april', 'radish-may']);
  });

  it('is nothing at all where the space does not hold the plant named', () => {
    expect(plantingsUnderOneCover(garden(), 'gone')).toEqual([]);
  });
});
