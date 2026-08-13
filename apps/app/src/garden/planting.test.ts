import { describe, expect, it } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantCount, plantsByContainer } from './planting';

/**
 * A planting carries a count, and four basil in one row of the data are four
 * plants standing in the bed. That distinction is what lets one component be a
 * portrait in April and a map in July.
 */

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

describe('plantsByContainer', () => {
  it('expands a planting into the plants it stands for', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'radish', quantity: 4 }],
    });
    expect(plantsByContainer(space, CROPS).get('bed')).toHaveLength(4);
  });

  it('draws nothing for a planting the gardener has only chosen', () => {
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
    expect(plantsByContainer(space, CROPS).size).toBe(0);
    expect(plantCount(space, CROPS)).toBe(0);
  });

  it('draws nothing for a crop nothing has curated, rather than failing the bed', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'known', container: 'bed', crop: 'radish', quantity: 2 },
        { id: 'unknown', container: 'bed', crop: 'nothing-curated', quantity: 2 },
      ],
    });
    expect(plantCount(space, CROPS)).toBe(2);
  });
});
