import { describe, expect, it } from 'vitest';

import type { Container } from '@trellis/domain';

import {
  CAPACITY_BASES,
  CAPACITY_CONDITIONS,
  capacityFor,
  containerFactsOf,
  containerSuitsCrop,
  depthSuffices,
  DEPTH_ROUNDING_CM,
} from './capacity.js';
import { plantCountFor } from './plant-count.js';
import { realCrops } from './fixtures.test-helper.js';

/**
 * What one container holds of one crop, against the real catalogue.
 *
 * Every figure asserted here is either a dimension of a container stated in the
 * test or a curated record's own published value, and each published value is
 * read back out of `data/crops` in the same test that uses it. So a curation
 * that widens a thinning band or drops a container kind fails here with the old
 * figure named rather than quietly changing what a gardener is offered.
 *
 * The bed is `back-raised-bed` from `data/fixtures/minneapolis-app-seed.yaml`: a
 * raised bed 30 cm deep holding 340 litres, which is 340,000 cubic centimetres
 * over 30 centimetres of depth, so 11,333.33 square centimetres of ground.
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

/**
 * A tray deep enough for anything in the catalogue that names one.
 *
 * Deliberately deeper than any curated minimum, so a crop refused here is
 * refused for being the wrong kind of thing rather than for being too shallow.
 */
const A_DEEP_TRAY: Container = {
  id: 'sill-tray',
  kind: 'windowsill_tray',
  label: 'the tray on the sill',
  depth_cm: 30,
  quantity: 1,
};

/** A pot, which is the kind that holds potting mix and nothing else. */
const A_POT: Container = {
  id: 'pot',
  kind: 'pot',
  label: 'the pot by the door',
  depth_cm: 30,
  quantity: 1,
};

/**
 * Ten square metres of bed, 30 cm deep.
 *
 * A bed with room for a crop that will not root in it, which is the one shape
 * that can show the four answers are independent of each other.
 */
const A_WIDE_SHALLOW_BED: Container = {
  id: 'wide-bed',
  kind: 'raised_bed',
  label: 'the long bed',
  depth_cm: 30,
  volume_l: 3000,
  quantity: 1,
  growing_medium: 'garden_soil',
};

/** The ground the seeded bed offers, in square centimetres. */
const SEEDED_BED_AREA_CM2 = (340 * 1000) / 30;

describe('the material gate', () => {
  it('takes a crop whose record names this kind of container', async () => {
    const crop = (await realCrops()).get('radish');
    expect(crop?.suitability.container_kinds).toContain('windowsill_tray');

    const capacity = capacityFor({ container: A_DEEP_TRAY, crop, sharing: 1 });
    expect(capacity.conditions.material).toBe('met');
    expect(capacity.holdsTheCrop).toBe(true);
  });

  it('refuses a crop whose record does not name it, at any depth', async () => {
    const crop = (await realCrops()).get('carrot');
    expect(crop?.suitability.container_kinds).not.toContain('windowsill_tray');
    // The tray is deeper than the carrot's own minimum, so the depth is not
    // what refuses it: a tray is the wrong thing altogether.
    expect(crop?.suitability.container_depth_min_cm).toBe(25.4);

    const capacity = capacityFor({ container: A_DEEP_TRAY, crop, sharing: 1 });
    expect(capacity.conditions.material).toBe('unmet');
    expect(capacity.conditions.depth).toBe('met');
    expect(capacity.holdsTheCrop).toBe(false);
  });

  it('answers nothing about a crop the catalogue in hand has no record for', () => {
    const capacity = capacityFor({ container: SEEDED_BED, crop: undefined, sharing: 1 });
    expect(capacity.conditions.material).toBe('not_known');
    expect(capacity.conditions.depth).toBe('not_known');
    expect(capacity.conditions.fill).toBe('not_known');
    // Nothing the product cannot answer ever refuses a crop.
    expect(capacity.holdsTheCrop).toBe(true);
  });
});

describe('the depth gate', () => {
  it('refuses a crop that wants more rooting depth than the bed has', async () => {
    const crop = (await realCrops()).get('watermelon');
    expect(crop?.suitability.container_depth_min_cm).toBe(61);

    const capacity = capacityFor({ container: SEEDED_BED, crop, sharing: 1 });
    expect(capacity.conditions.depth).toBe('unmet');
    expect(capacity.holdsTheCrop).toBe(false);
  });

  it('takes a bed of exactly the depth the record asked for', async () => {
    const crop = (await realCrops()).get('cherry-tomato');
    expect(crop?.suitability.container_depth_min_cm).toBe(30.5);
    const exactly: Container = { ...SEEDED_BED, depth_cm: 30.5 };

    expect(capacityFor({ container: exactly, crop, sharing: 1 }).conditions.depth).toBe('met');
    expect(depthSuffices(30.5, 30.5)).toBe(true);
  });

  it('takes a bed short of it by less than the two roundings', async () => {
    const crop = (await realCrops()).get('cherry-tomato');
    const rounded: Container = { ...SEEDED_BED, depth_cm: 30.5 - DEPTH_ROUNDING_CM };
    const shallower: Container = { ...SEEDED_BED, depth_cm: 30.5 - DEPTH_ROUNDING_CM - 0.1 };

    expect(capacityFor({ container: rounded, crop, sharing: 1 }).conditions.depth).toBe('met');
    expect(capacityFor({ container: shallower, crop, sharing: 1 }).conditions.depth).toBe('unmet');
  });

  it('answers nothing where the record publishes no minimum', async () => {
    const crop = (await realCrops()).get('celosia');
    // The one curated record that gates on no depth at all, because no source
    // publishes one for it. It is the record declining to ask rather than the
    // bed answering, so the condition is not known rather than met.
    expect(crop?.suitability.container_depth_min_cm).toBeUndefined();

    const capacity = capacityFor({ container: SEEDED_BED, crop, sharing: 1 });
    expect(capacity.conditions.depth).toBe('not_known');
  });
});

describe('the room', () => {
  it('is the ground over the square one plant of the crop stands in', async () => {
    const crop = (await realCrops()).get('radish');
    expect(crop?.sowing.spacing_in_row_cm?.max).toBe(10.2);
    expect(SEEDED_BED_AREA_CM2).toBeCloseTo(11_333.33, 2);

    const capacity = capacityFor({ container: SEEDED_BED, crop, sharing: 1 });
    expect(capacity.count).toBe(108);
    expect(capacity.conditions.room).toBe('met');
  });

  it('is divided between the crops that share the container', async () => {
    const crop = (await realCrops()).get('radish');
    expect(capacityFor({ container: SEEDED_BED, crop, sharing: 3 }).count).toBe(36);
  });

  it('is nought where the share is smaller than one plant of the crop', async () => {
    const crop = (await realCrops()).get('cherry-tomato');
    expect(crop?.sowing.spacing_in_row_cm?.max).toBe(61);
    // A tenth of 11,333.33 is 1,133.33, and one cherry tomato stands in 3,721.

    const capacity = capacityFor({ container: SEEDED_BED, crop, sharing: 10 });
    expect(capacity.count).toBe(0);
    expect(capacity.conditions.room).toBe('unmet');
    // Full is not the same as wrong: the bed still suits the crop.
    expect(capacity.holdsTheCrop).toBe(true);
  });

  it('falls back to what the container is where no area divides out of it', async () => {
    const crop = (await realCrops()).get('cherry-tomato');
    // A bag's stated volume is not its length by its width by its depth, so no
    // area divides back out of it. Three bags, three tomatoes.
    expect(capacityFor({ container: SEEDED_BAGS, crop, sharing: 1 }).count).toBe(3);
    expect(capacityFor({ container: SEEDED_BAGS, crop, sharing: 3 }).count).toBe(1);
    expect(capacityFor({ container: A_POT, crop, sharing: 3 }).count).toBe(0);
  });
});

describe('the basis', () => {
  it('names the ground at the crop\u2019s own spacing where the container states an area', async () => {
    const crop = (await realCrops()).get('radish');

    expect(capacityFor({ container: SEEDED_BED, crop, sharing: 1 }).basis).toBe(
      'the_ground_at_its_spacing',
    );
  });

  it('names one for each container where no area divides out of it', async () => {
    const crop = (await realCrops()).get('cherry-tomato');

    // A bag and a pot each state a volume that is not a box, so the crop’s own
    // square has nothing to divide into and the container itself is the answer.
    expect(capacityFor({ container: SEEDED_BAGS, crop, sharing: 1 }).basis).toBe(
      'one_for_each_container',
    );
    expect(capacityFor({ container: A_POT, crop, sharing: 1 }).basis).toBe(
      'one_for_each_container',
    );
  });

  it('names one for each container where the crop publishes no spacing to divide by', () => {
    // A slug the catalogue in hand no longer holds. The bed states its area
    // perfectly well and there is no square to divide it into, so the basis is
    // the container rather than a ground figure nothing was read against.
    expect(capacityFor({ container: SEEDED_BED, crop: undefined, sharing: 1 }).basis).toBe(
      'one_for_each_container',
    );
  });

  it('is a figure the count really was read off, over the whole catalogue', async () => {
    const crops = await realCrops();
    for (const container of [SEEDED_BED, SEEDED_BAGS, A_DEEP_TRAY, A_POT, A_WIDE_SHALLOW_BED]) {
      for (const crop of crops.values()) {
        const capacity = capacityFor({ container, crop, sharing: 1 });

        expect(CAPACITY_BASES).toContain(capacity.basis);
        // The bag arm is the container’s own quantity and nothing else, so a
        // count that is not that quantity cannot have come off it.
        if (capacity.basis === 'one_for_each_container') {
          expect(capacity.count).toBe(container.quantity);
        }
      }
    }
  });
});

describe('the fill', () => {
  it('is met where what the gardener said is in it suits the crop', async () => {
    const crop = (await realCrops()).get('radish');
    expect(crop?.medium.media).toContain('raised_bed_mix');
    const filled: Container = { ...SEEDED_BED, growing_medium: 'raised_bed_mix' };

    expect(capacityFor({ container: filled, crop, sharing: 1 }).conditions.fill).toBe('met');
  });

  it('is unmet where it suits the crop but not the container it is in', async () => {
    const crop = (await realCrops()).get('radish');
    // The crop tolerates garden soil and a pot does not hold it: NC State
    // chapter 16 says never to use soil from the yard in a container. So the
    // overlap of the two is empty and the fill is what is wrong.
    expect(crop?.medium.media).toContain('garden_soil');
    const soil: Container = { ...A_POT, growing_medium: 'garden_soil' };

    const capacity = capacityFor({ container: soil, crop, sharing: 1 });
    expect(capacity.conditions.fill).toBe('unmet');
    // It states the fill and never overrules the gardener on it.
    expect(capacity.holdsTheCrop).toBe(true);
  });

  it('answers nothing where the gardener has not said what is in it', async () => {
    const crop = (await realCrops()).get('radish');
    expect(SEEDED_BED.growing_medium).toBeUndefined();

    expect(capacityFor({ container: SEEDED_BED, crop, sharing: 1 }).conditions.fill).toBe(
      'not_known',
    );
  });
});

describe('the four answers are independent', () => {
  it('states the room and the fill a bed really has, even too shallow for the crop', async () => {
    const crop = (await realCrops()).get('watermelon');
    expect(crop?.suitability.container_kinds).toContain('raised_bed');
    expect(crop?.suitability.container_depth_min_cm).toBe(61);
    expect(crop?.sowing.spacing_in_row_cm?.max).toBe(152.4);
    expect(crop?.medium.media).toContain('garden_soil');

    // Ten square metres over a 152.4 by 152.4 square is 4.3 plants, and the bed
    // is 30 cm deep against a crop that wants 61.
    const capacity = capacityFor({ container: A_WIDE_SHALLOW_BED, crop, sharing: 1 });
    expect(capacity.conditions).toEqual({
      material: 'met',
      depth: 'unmet',
      room: 'met',
      fill: 'met',
    });
    expect(capacity.count).toBe(4);
    expect(capacity.holdsTheCrop).toBe(false);
  });

  it('answers every condition on the list and nothing else', async () => {
    const crop = (await realCrops()).get('radish');
    const capacity = capacityFor({ container: SEEDED_BED, crop, sharing: 1 });

    expect(Object.keys(capacity.conditions).sort()).toEqual([...CAPACITY_CONDITIONS].sort());
    for (const condition of CAPACITY_CONDITIONS) {
      expect(['met', 'unmet', 'not_known']).toContain(capacity.conditions[condition]);
    }
  });
});

describe('one judgement, and every reader takes it', () => {
  it('is the same answer `containerSuitsCrop` gives, over the whole catalogue', async () => {
    const crops = await realCrops();
    for (const container of [SEEDED_BED, SEEDED_BAGS, A_DEEP_TRAY, A_POT]) {
      for (const crop of crops.values()) {
        expect(containerSuitsCrop(crop, containerFactsOf(container))).toBe(
          capacityFor({ container, crop, sharing: 1 }).holdsTheCrop,
        );
      }
    }
  });

  it('is the room a planting is created with, floored at one plant', async () => {
    const crops = await realCrops();
    for (const sharing of [1, 3, 10]) {
      for (const crop of crops.values()) {
        expect(plantCountFor({ container: SEEDED_BED, crop, sharing })).toBe(
          Math.max(1, capacityFor({ container: SEEDED_BED, crop, sharing }).count),
        );
      }
    }
  });
});
