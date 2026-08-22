import { describe, expect, it } from 'vitest';

import {
  containerKey,
  cropInContainerKey,
  jobSubjectKey,
  plantingsOfTheCropInTheContainer,
} from './subject.js';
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

describe('the key plants sharing one job over a container share', () => {
  it('is the container and the crop together', () => {
    const [april, may, pot, basil] = garden().plantings;

    expect(cropInContainerKey(april!)).toBe(cropInContainerKey(may!));
    expect(cropInContainerKey(april!)).not.toBe(cropInContainerKey(pot!));
    expect(cropInContainerKey(april!)).not.toBe(cropInContainerKey(basil!));
  });
});

describe('the key plants sharing one job over a whole container share', () => {
  it('is the container alone, whatever crop is standing in it', () => {
    const [april, may, pot, basil] = garden().plantings;

    expect(containerKey(april!)).toBe(containerKey(may!));
    expect(containerKey(april!)).toBe(containerKey(basil!));
    expect(containerKey(april!)).not.toBe(containerKey(pot!));
  });
});

describe('what one job is about', () => {
  it('is the plant for a family that speaks for one plant', () => {
    const space = garden();

    expect(jobSubjectKey(space, 'radish-april', 'harvest')).toBe('radish-april');
    expect(jobSubjectKey(space, 'radish-may', 'harvest')).toBe('radish-may');
  });

  it('is the crop in the container for the heat interrupt and the three waterings', () => {
    const space = garden();

    for (const family of [
      'heat.protect',
      'water.outdoor',
      'water.indoor',
      'water.greenhouse',
    ] as const) {
      expect(jobSubjectKey(space, 'radish-april', family)).toBe(
        jobSubjectKey(space, 'radish-may', family),
      );
      expect(jobSubjectKey(space, 'radish-april', family)).not.toBe(
        jobSubjectKey(space, 'radish-pot', family),
      );
      // The crop is half of the key, so the basil beside the radish is a
      // second job. That is the line the frost interrupt does not draw.
      expect(jobSubjectKey(space, 'radish-april', family)).not.toBe(
        jobSubjectKey(space, 'basil', family),
      );
    }
  });

  it('is the container alone for the frost interrupt, across crops', () => {
    const space = garden();

    expect(jobSubjectKey(space, 'radish-april', 'frost.protect')).toBe(
      jobSubjectKey(space, 'radish-may', 'frost.protect'),
    );
    expect(jobSubjectKey(space, 'radish-april', 'frost.protect')).toBe(
      jobSubjectKey(space, 'basil', 'frost.protect'),
    );
    expect(jobSubjectKey(space, 'radish-april', 'frost.protect')).not.toBe(
      jobSubjectKey(space, 'radish-pot', 'frost.protect'),
    );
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

describe('every plant one job over a container speaks for', () => {
  it('is every plant of that crop in that container', () => {
    const covered = plantingsOfTheCropInTheContainer(garden(), 'radish-april').map((one) => one.id);

    expect(covered).toEqual(['radish-april', 'radish-may']);
  });

  it('is nothing at all where the space does not hold the plant named', () => {
    expect(plantingsOfTheCropInTheContainer(garden(), 'gone')).toEqual([]);
  });
});
