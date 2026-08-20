import { describe, expect, it } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantTally, plantsByContainer } from './planting';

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

  it('draws a planting the gardener has only chosen as a site in the bed it goes into', () => {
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
    const plants = plantsByContainer(space, CROPS).get('bed') ?? [];
    expect(plants).toHaveLength(4);
    expect(plants.every((plant) => plant.state === 'planned')).toBe(true);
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

  it('draws nothing for a crop nothing has curated, rather than failing the bed', () => {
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
});
