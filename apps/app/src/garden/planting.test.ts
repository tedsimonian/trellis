import { describe, expect, it } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantTally } from './planting';

/**
 * A planting carries a count, and four basil in one row of the data are four
 * plants standing in the bed. Every count the Garden tab states about a space
 * turns on that distinction and on the one beside it, which is whether a plant
 * is in the ground or is still a spot the gardener has chosen a crop for.
 */

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

describe('plantTally', () => {
  it('counts the plants a planting stands for and not the plantings', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 4 }],
    });
    expect(plantTally(space, CROPS)).toStrictEqual({ planted: 4, planned: 0 });
  });

  it('counts a planting the gardener has only chosen as still to go in', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        {
          id: 'p',
          container: 'bed',
          crop: 'radish',
          quantity: 4,
          status: 'planned',
          stage: 'sown',
        },
      ],
    });
    expect(plantTally(space, CROPS)).toStrictEqual({ planted: 0, planned: 4 });
  });

  it('counts what is in the ground and what is still to go in, apart', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'in', container: 'bed', crop: 'radish', quantity: 2 },
        {
          id: 'chosen',
          container: 'bed',
          crop: 'basil',
          quantity: 3,
          status: 'planned',
          stage: 'sown',
        },
      ],
    });
    expect(plantTally(space, CROPS)).toStrictEqual({ planted: 2, planned: 3 });
  });

  it('counts nothing for a crop nothing has curated, rather than failing the bed', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'known', container: 'bed', crop: 'radish', quantity: 2 },
        { id: 'unknown', container: 'bed', crop: 'nothing-curated', quantity: 2 },
      ],
    });
    expect(plantTally(space, CROPS)).toStrictEqual({ planted: 2, planned: 0 });
  });

  it("counts every container of the space, because the count is the bed's", () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }, { id: 'pot', kind: 'pot' }],
      plantings: [
        { id: 'roots', container: 'bed', crop: 'radish', quantity: 40 },
        { id: 'leaves', container: 'pot', crop: 'basil', quantity: 4 },
      ],
    });
    expect(plantTally(space, CROPS)).toStrictEqual({ planted: 44, planned: 0 });
  });
});
