import { describe, expect, it } from 'vitest';

import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { plantChips, plantCount, plantsByContainer } from './planting';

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

describe('plantChips', () => {
  it('says what is growing by crop, and never twice for two successions of it', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'march', container: 'bed', crop: 'radish', quantity: 40 },
        { id: 'april', container: 'bed', crop: 'radish', quantity: 40 },
      ],
    });
    expect(plantChips(space, CROPS).map((chip) => chip.label)).toStrictEqual(['Radish 80']);
  });

  it('says sown rather than a count while nothing of it is above ground', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [{ id: 'p', container: 'bed', crop: 'basil', quantity: 3, stage: 'sown' }],
    });
    const chip = plantChips(space, CROPS)[0];
    expect(chip?.label).toBe('Basil sown');
    expect(chip?.sown).toBe(true);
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
    expect(plantChips(space, CROPS).map((chip) => chip.form)).toStrictEqual(['bed', 'pot']);
  });

  it('takes that form from the container the crop was first planted in', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [
        { id: 'pot', kind: 'pot' },
        { id: 'bed', kind: 'raised_bed' },
      ],
      plantings: [
        { id: 'first', container: 'pot', crop: 'radish' },
        { id: 'second', container: 'bed', crop: 'radish' },
      ],
    });
    expect(plantChips(space, CROPS)[0]?.form).toBe('pot');
  });

  it('carries at most two, because a garden that annotates everything is a list', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }],
      plantings: [
        { id: 'a', container: 'bed', crop: 'radish' },
        { id: 'b', container: 'bed', crop: 'basil' },
        { id: 'c', container: 'bed', crop: 'nothing-curated' },
      ],
    });
    expect(plantChips(space, CROPS)).toHaveLength(2);
  });
});
