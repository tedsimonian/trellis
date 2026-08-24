import { describe, expect, it } from 'vitest';

import type { Container } from '@trellis/domain';

import { plantCountFor } from './plant-count.js';
import { realCrops } from './fixtures.test-helper.js';

/**
 * The count a bed is offered seed for, against the real catalogue.
 *
 * Every figure asserted here is either a dimension of a committed fixture or a
 * curated record's own published spacing, and each spacing is read back out of
 * `data/crops` in the same test that uses it. So a curation that widens a
 * thinning band fails here with the old figure named rather than quietly
 * changing how much seed a gardener is asked to buy.
 *
 * The bed is `back-raised-bed` from `data/fixtures/minneapolis-app-seed.yaml`:
 * a raised bed 30 cm deep holding 340 litres, which is 340,000 cubic
 * centimetres over 30 centimetres of depth, so 11,333.33 square centimetres of
 * ground.
 */

/** The seeded garden's own raised bed, stated exactly as the fixture states it. */
const SEEDED_BED: Container = {
  id: 'back-raised-bed',
  kind: 'raised_bed',
  label: 'back raised bed',
  depth_cm: 30,
  volume_l: 340,
  quantity: 1,
};

/** The seeded garden's own grow bags, which state a volume that is not a box. */
const SEEDED_BAGS: Container = {
  id: 'grow-bags',
  kind: 'grow_bag',
  label: 'grow bags by the fence',
  depth_cm: 35,
  volume_l: 40,
  quantity: 3,
};

/** The ground the seeded bed offers, in square centimetres. */
const SEEDED_BED_AREA_CM2 = (340 * 1000) / 30;

describe('the count a container of known dimensions holds', () => {
  it('fits the radish the curated record publishes a thinning figure for', async () => {
    const crop = (await realCrops()).get('radish');
    // The record's own figure, so a re-curation moves this test rather than the
    // product silently. `.max` is the end all three cards that state a spacing
    // already state; see `plantCountFor`.
    expect(crop?.sowing.spacing_in_row_cm?.max).toBe(10.2);

    // 11,333.33 square centimetres over a 10.2 by 10.2 square is 108.9 plants.
    expect(SEEDED_BED_AREA_CM2).toBeCloseTo(11_333.33, 2);
    expect(plantCountFor({ container: SEEDED_BED, crop, sharing: 1 })).toBe(108);
  });

  it('fits far fewer of a crop that stands further apart', async () => {
    const crops = await realCrops();
    const lettuce = crops.get('lettuce');
    const tomato = crops.get('cherry-tomato');
    expect(lettuce?.sowing.spacing_in_row_cm?.max).toBe(30.5);
    expect(tomato?.sowing.spacing_in_row_cm?.max).toBe(61);

    // The same bed: 11,333.33 over 30.5 squared is 12.1, and over 61 squared is 3.0.
    expect(plantCountFor({ container: SEEDED_BED, crop: lettuce, sharing: 1 })).toBe(12);
    expect(plantCountFor({ container: SEEDED_BED, crop: tomato, sharing: 1 })).toBe(3);
  });

  it('divides the bed between the crops that share it', async () => {
    const crop = (await realCrops()).get('radish');
    // A third of 11,333.33 over the same square is 36.3.
    expect(plantCountFor({ container: SEEDED_BED, crop, sharing: 3 })).toBe(36);
  });

  it('counts every one of the containers a record stands for', async () => {
    const crop = (await realCrops()).get('radish');
    const three: Container = { ...SEEDED_BED, quantity: 3 };
    expect(plantCountFor({ container: three, crop, sharing: 1 })).toBe(108 * 3 + 2);
  });
});

describe('where nothing can be read', () => {
  it('gives one plant per container where the container is not a box', async () => {
    const crop = (await realCrops()).get('cherry-tomato');
    // A bag's stated volume is not its length by its width by its depth, so no
    // area divides back out of it. Three bags, three tomatoes.
    expect(plantCountFor({ container: SEEDED_BAGS, crop, sharing: 1 })).toBe(3);
  });

  it('gives one plant per container where the bed states no volume', async () => {
    const crop = (await realCrops()).get('radish');
    const unmeasured: Container = { ...SEEDED_BED, volume_l: undefined, quantity: 2 };
    expect(plantCountFor({ container: unmeasured, crop, sharing: 1 })).toBe(2);
  });

  it('gives one plant where the catalogue has no record for the crop at all', () => {
    expect(plantCountFor({ container: SEEDED_BED, crop: undefined, sharing: 1 })).toBe(1);
  });

  it('never answers below one plant, however the bed is shared', async () => {
    const crop = (await realCrops()).get('cherry-tomato');
    // Three tomatoes' worth of bed shared ten ways is a third of a plant, and a
    // planting exists because the gardener chose to grow the crop.
    expect(plantCountFor({ container: SEEDED_BED, crop, sharing: 10 })).toBe(1);
    expect(plantCountFor({ container: SEEDED_BAGS, crop, sharing: 10 })).toBe(1);
  });
});

describe('every curated record answers', () => {
  it('publishes a standing spacing, so no crop falls to the container fallback', async () => {
    const crops = await realCrops();
    const silent = [...crops.values()]
      .filter((crop) => crop.sowing.spacing_in_row_cm === undefined)
      .map((crop) => crop.slug);
    expect(silent).toEqual([]);
  });

  it('names the only two crops the seeded bed cannot hold two of', async () => {
    const crops = await realCrops();
    const alone = [...crops.values()]
      .filter((crop) => plantCountFor({ container: SEEDED_BED, crop, sharing: 1 }) === 1)
      .map((crop) => crop.slug)
      .sort();
    // Four, and each of them for its own published reason. Cosmos stands
    // 91.4 cm apart and sunflower 76.2 cm, so one really is what fits a bed of
    // 1.13 square metres. Squash and watermelon stand 152.4 cm apart, which is
    // more ground than the whole bed, so the floor is what answers for those
    // two: one plant rather than nought, because the gardener chose to grow it.
    expect(alone).toEqual(['cosmos', 'squash', 'sunflower', 'watermelon']);
    expect(crops.get('cosmos')?.sowing.spacing_in_row_cm?.max).toBe(91.4);
    expect(crops.get('sunflower')?.sowing.spacing_in_row_cm?.max).toBe(76.2);
    expect(crops.get('squash')?.sowing.spacing_in_row_cm?.max).toBe(152.4);
    expect(crops.get('watermelon')?.sowing.spacing_in_row_cm?.max).toBe(152.4);
  });
});
