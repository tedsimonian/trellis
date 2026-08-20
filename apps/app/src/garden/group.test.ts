import { PLAN_ALLOWANCES } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenCaps } from '../entitlement/caps';
import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { GROUP_FLOOR, countAfterStep, groupNamed, plantGroups, stepIsSpent } from './group';

/**
 * The group is what a tap acts on: one crop, in one container, sown on one day.
 *
 * Three counts, three questions, and none of them is the same number. These
 * tests hold the third one apart from the other two.
 */

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

describe('plantGroups', () => {
  it('gives every planting its own group, including two successions of one crop', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'march', container: 'bed', crop: 'radish', quantity: 40 },
        { id: 'april', container: 'bed', crop: 'radish', quantity: 40 },
      ],
    });
    expect(plantGroups(space, CROPS).map((group) => group.plantingId)).toStrictEqual([
      'march',
      'april',
    ]);
  });

  it('leaves no group out, however many the space holds', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'a', container: 'bed', crop: 'radish' },
        { id: 'b', container: 'bed', crop: 'basil' },
        { id: 'c', container: 'bed', crop: 'radish' },
      ],
    });
    expect(plantGroups(space, CROPS)).toHaveLength(3);
  });

  it('says sown rather than a count while nothing of it is above ground', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'basil', quantity: 3, stage: 'sown' }],
    });
    const group = plantGroups(space, CROPS)[0];
    expect(group?.label).toBe('Basil sown');
    expect(group?.state).toBe('sown');
    // The count is still the group's own, because the stepper is where the
    // gardener states what they actually sowed.
    expect(group?.count).toBe(3);
  });

  it('carries the form of what the crop is standing in, which is the glyph it draws', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'bed', kind: 'raised_bed' },
        { id: 'pot', kind: 'pot' },
      ],
      plantings: [
        { id: 'in-the-bed', container: 'bed', crop: 'radish' },
        { id: 'in-the-pot', container: 'pot', crop: 'basil' },
      ],
    });
    expect(plantGroups(space, CROPS).map((group) => group.form)).toStrictEqual(['bed', 'pot']);
  });

  it('draws no group for a crop nothing has curated, rather than failing the bed', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'known', container: 'bed', crop: 'radish' },
        { id: 'unknown', container: 'bed', crop: 'nothing-curated' },
      ],
    });
    expect(plantGroups(space, CROPS).map((group) => group.plantingId)).toStrictEqual(['known']);
  });

  it('says a crop the gardener has only chosen is still to plant', () => {
    // It drew no group at all until 2026-08-20, so a bed whose crops were all
    // chosen had no chip row under its picture and the empty-space sentence over
    // it. See finding 3 of the fourth walkthrough.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', status: 'planned' }],
    });
    const group = plantGroups(space, CROPS)[0];
    expect(group?.label).toBe('Radish to plant');
    expect(group?.state).toBe('planned');
  });

  it('never calls a chosen planting sown, whatever stage its record carries', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'p', container: 'bed', crop: 'radish', status: 'planned', stage: 'vegetative' },
      ],
    });
    expect(plantGroups(space, CROPS)[0]?.state).toBe('planned');
  });

  it('counts only what is in the ground on a chip that states a count', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'in', container: 'bed', crop: 'radish', quantity: 6 },
        { id: 'next', container: 'bed', crop: 'radish', quantity: 40, status: 'planned' },
      ],
    });
    expect(plantGroups(space, CROPS).map((group) => group.label)).toStrictEqual([
      'Radish 6',
      'Radish to plant',
    ]);
  });
});

describe('groupNamed', () => {
  it('answers nothing for a planting the space no longer holds', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish' }],
    });
    const groups = plantGroups(space, CROPS);
    expect(groupNamed(groups, 'p')?.plantingId).toBe('p');
    expect(groupNamed(groups, 'gone')).toBeNull();
  });
});

describe('countAfterStep', () => {
  it('moves the count by one press', () => {
    expect(countAfterStep(4, 1)).toBe(5);
    expect(countAfterStep(4, -1)).toBe(3);
  });

  it('stops at the floor, because a group of nought is not a group', () => {
    expect(countAfterStep(GROUP_FLOOR, -1)).toBe(GROUP_FLOOR);
    expect(stepIsSpent(GROUP_FLOOR, -1)).toBe(true);
    expect(stepIsSpent(GROUP_FLOOR, 1)).toBe(false);
  });

  it('has no ceiling, because the plan meters plantings and not plants', () => {
    expect(countAfterStep(Number.MAX_SAFE_INTEGER - 1, 1)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe('the three counts stay three counts', () => {
  /**
   * The distinction the entitlement work landed with, held here because this is
   * the surface most likely to collapse it. Adding a plant to a sowing adds no
   * record, so the plan's planting ceiling does not move: metering it would
   * charge a gardener for thinning their own bed.
   */
  it('leaves the plan exactly where it was when a group grows', () => {
    const before = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 1 }],
    });
    const after = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 40 }],
    });
    const free = PLAN_ALLOWANCES.free;
    expect(gardenCaps([after], free).plantings).toStrictEqual(gardenCaps([before], free).plantings);
    // And the drawing does move, because that count asks a different question.
    expect(plantGroups(after, CROPS)[0]?.count).toBe(40);
  });
});
