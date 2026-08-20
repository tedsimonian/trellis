import { tokens } from '@trellis/design-tokens';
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

describe('a bed carrying a succession chain', () => {
  it('draws each batch at the size its own stage says, not one size for the crop', () => {
    // What the succession card's own success criterion promises: "the bed is
    // carrying two batches at different sizes rather than one that all arrives
    // at once". Answering the card writes the batch, and the two batches then
    // stand at different stages, which is what the drawing reads.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'first', container: 'bed', crop: 'radish', quantity: 2, stage: 'vegetative' },
        { id: 'batch', container: 'bed', crop: 'radish', quantity: 2, stage: 'sown' },
      ],
    });

    const drawn = plantsByContainer(space, CROPS).get('bed') ?? [];
    const states = new Map(drawn.map((plant) => [plant.plantingId, plant.state]));

    expect(drawn).toHaveLength(4);
    expect(states.get('first')).not.toBe(states.get('batch'));
  });
});

describe('a container holding several batches of one crop', () => {
  it('deals the batches turn by turn, so the picture is of the bed and not of its first row', () => {
    // The drawing takes the first `plotMaxGlyphsPerContainer` plants off this
    // list. Laid out one planting after another, a bed of nine sowings of forty
    // radish spent all twelve places on the first sowing.
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'first', container: 'bed', crop: 'radish', quantity: 40 },
        { id: 'second', container: 'bed', crop: 'radish', quantity: 40 },
        { id: 'third', container: 'bed', crop: 'radish', quantity: 40 },
      ],
    });

    const drawn = (plantsByContainer(space, CROPS).get('bed') ?? []).slice(
      0,
      tokens.renderRule.plotMaxGlyphsPerContainer,
    );

    expect(new Set(drawn.map((plant) => plant.plantingId))).toStrictEqual(
      new Set(['first', 'second', 'third']),
    );
  });

  it('leaves a bed with one planting of each crop laid out exactly as it was', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'leaves', container: 'bed', crop: 'basil', quantity: 4 },
        { id: 'roots', container: 'bed', crop: 'radish', quantity: 40 },
      ],
    });

    const ids = (plantsByContainer(space, CROPS).get('bed') ?? []).map(
      (plant) => plant.plantingId,
    );

    expect(ids).toStrictEqual([
      ...Array.from({ length: 4 }, () => 'leaves'),
      ...Array.from({ length: 40 }, () => 'roots'),
    ]);
  });
});
