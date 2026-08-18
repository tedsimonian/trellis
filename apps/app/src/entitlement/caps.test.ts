import { FREE_GARDEN_SPACES, PLAN_ALLOWANCES, type PlanAllowances } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { drawsSpaceRow } from '../garden/add-entry';
import { cropOf, cropsOf, gardenSpaceOf } from '../garden/garden.test-helper';
import { plantCount } from '../garden/planting';
import { containerRung, spaceRung } from '../garden/scale';
import {
  gardenCaps,
  heldFromAddingAPlant,
  heldFromAddingASpace,
  plantingRoomIsSpent,
  refusesPick,
  roomForAFirstGarden,
  roomForAPlant,
  roomForAnotherSpace,
} from './caps';
import { CURRENT_ALLOWANCES, CURRENT_TIER } from './plan';

/**
 * What a plan lets the gardener add next, and the one thing this must never do:
 * count a row of thirty radishes as thirty plantings.
 */

const FREE = PLAN_ALLOWANCES.free;
const CROPS = cropsOf([cropOf('radish', 'Radish', 'root')]);

/** A garden of one bed holding one sowing of the given size. */
function oneRowOf(plants: number) {
  return gardenSpaceOf({
    id: 'space-1',
    containers: [{ id: 'bed' }],
    plantings: [{ id: 'row', container: 'bed', crop: 'radish', quantity: plants }],
  });
}

describe('the plan the app enforces against', () => {
  it('is the free one, because nothing in the product can put a gardener on another', () => {
    expect(CURRENT_TIER).toBe('free');
    expect(CURRENT_ALLOWANCES).toBe(FREE);
  });
});

describe('the two counts, on a real garden', () => {
  const THIRTY_IN_A_ROW = oneRowOf(30);

  it('counts one planting where the drawing counts thirty plants', () => {
    expect(gardenCaps([THIRTY_IN_A_ROW], FREE).plantings.held).toBe(1);
    expect(plantCount(THIRTY_IN_A_ROW, CROPS)).toBe(30);
  });

  it('leaves a gardener with thirty radishes nine plantings of room', () => {
    expect(gardenCaps([THIRTY_IN_A_ROW], FREE).plantings.left).toBe(9);
  });

  it('reaches the planting ceiling on the tenth sowing and not before', () => {
    const ten = gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'bed' }],
      plantings: Array.from({ length: 10 }, (_, index) => ({
        id: `row-${String(index)}`,
        container: 'bed',
        crop: 'radish',
      })),
    });
    expect(gardenCaps([ten], FREE).plantings.reached).toBe(true);
    expect(gardenCaps([oneRowOf(1)], FREE).plantings.reached).toBe(false);
  });
});

describe('the container ceiling', () => {
  it('counts the three grow bags one record holds', () => {
    const bags = gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'bags', kind: 'grow_bag', quantity: 3 }],
    });
    const caps = gardenCaps([bags], FREE);
    expect(caps.containers.held).toBe(3);
    expect(caps.containers.reached).toBe(true);
  });

  it('sits inside the rung the design system draws at full size', () => {
    // The captain's own reasoning for the figure: a free garden is always drawn
    // in the simplest form the ladder has. If either number moves without the
    // other, this is where it shows.
    const ceiling = FREE.garden.containers;
    expect(ceiling).not.toBeNull();
    expect(containerRung(ceiling ?? 0)).toBe('full');
  });
});

describe('the space ceiling and the way in to adding one', () => {
  /**
   * The reasoning behind `FREE_GARDEN_SPACES`, held to the ladder that produced
   * it.
   *
   * The domain package cannot import the app, so the figure carries its reason
   * in prose there and is proved here, which is the one place both halves are
   * on the same side of the fence. Two things have to stay true together: every
   * count up to the ceiling draws the add card, so the flow is reachable at all
   * of them, and the ceiling itself draws it, so the refusal a gardener meets
   * at the cap is reachable by pressing the real control rather than only by a
   * test naming the route.
   */
  it('draws the add card at every count the plan holds, the ceiling included', () => {
    for (let spaces = 1; spaces <= FREE_GARDEN_SPACES; spaces += 1) {
      expect(drawsSpaceRow(spaceRung(spaces))).toBe(true);
    }
  });

  it('is the last count that draws one, so a wider plan would hide its own refusal', () => {
    // From here the tab opens on the garden index, which carries no add control
    // at all. A ceiling above this would leave a gardener with no way to reach
    // either the flow or the screen that refuses it.
    expect(drawsSpaceRow(spaceRung(FREE_GARDEN_SPACES + 1))).toBe(false);
  });
});

describe('the room a flow is given', () => {
  it('gives a first garden the whole of what the plan allows', () => {
    expect(roomForAFirstGarden(FREE)).toEqual({ containers: 3, plantings: 10 });
  });

  it('gives one more space whatever the garden has not already spent', () => {
    const caps = gardenCaps([oneRowOf(1)], FREE);
    expect(roomForAnotherSpace(caps)).toEqual({ containers: 2, plantings: 9 });
  });

  it('gives an unmetered plan no ceiling to work to', () => {
    expect(roomForAFirstGarden(PLAN_ALLOWANCES.paid)).toEqual({
      containers: null,
      plantings: null,
    });
  });
});

describe('what stops a gardener adding a space', () => {
  it('is the space ceiling itself, once a free garden holds every space it may', () => {
    const full = Array.from({ length: FREE_GARDEN_SPACES }, (_, index) =>
      gardenSpaceOf({ id: `space-${String(index)}`, containers: [{ id: `bed-${String(index)}` }] }),
    );
    expect(heldFromAddingASpace(gardenCaps(full, FREE))).toEqual({
      cap: 'spaces',
      ceiling: FREE_GARDEN_SPACES,
    });
  });

  it('is nothing at all while the garden is under every one of the three', () => {
    // The whole point of raising the space figure: the add card leads to the
    // flow rather than to the refusal for a gardener who has room left.
    expect(heldFromAddingASpace(gardenCaps([oneRowOf(1)], FREE))).toBeNull();
  });

  it('is what would go in it, where the space count still has room', () => {
    // Reachable the moment the space ceiling moves and the container one does
    // not, which is the case the door has to catch: a flow that started here
    // would ask six questions and refuse the second one.
    const roomForSpaces: PlanAllowances = {
      ...FREE,
      garden: { ...FREE.garden, spaces: FREE_GARDEN_SPACES + 1 },
    };
    const bags = gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'bags', kind: 'grow_bag', quantity: 3 }],
    });
    expect(heldFromAddingASpace(gardenCaps([bags], roomForSpaces))).toEqual({
      cap: 'containers',
      ceiling: 3,
    });
  });

  it('is nothing at all on a plan that sets no ceiling', () => {
    expect(heldFromAddingASpace(gardenCaps([oneRowOf(1)], PLAN_ALLOWANCES.paid))).toBeNull();
  });
});

describe('what stops a gardener adding a plant', () => {
  /** A garden of one bed holding that many separate sowings. */
  function rowsOf(sowings: number) {
    return gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'bed' }],
      plantings: Array.from({ length: sowings }, (_, index) => ({
        id: `row-${String(index)}`,
        container: 'bed',
        crop: 'radish',
        quantity: 4,
      })),
    });
  }

  it('is the plantings ceiling, once a free garden holds every planting it may', () => {
    const ceiling = FREE.garden.plantings ?? 0;
    expect(heldFromAddingAPlant(gardenCaps([rowsOf(ceiling)], FREE))).toEqual({
      cap: 'plantings',
      ceiling,
    });
  });

  it('is nothing at all while the garden has room for one more', () => {
    expect(heldFromAddingAPlant(gardenCaps([oneRowOf(30)], FREE))).toBeNull();
  });

  it('is never the space or the container count, because this flow adds neither', () => {
    // A garden at both of the other two ceilings and under this one. Adding a
    // space is refused here and adding a plant is not, which is the whole
    // difference between the two doors.
    const full = Array.from({ length: FREE_GARDEN_SPACES }, (_, index) =>
      gardenSpaceOf({
        id: `space-${String(index)}`,
        containers: [{ id: `bed-${String(index)}`, kind: 'grow_bag', quantity: 3 }],
      }),
    );
    expect(heldFromAddingASpace(gardenCaps(full, FREE))).not.toBeNull();
    expect(heldFromAddingAPlant(gardenCaps(full, FREE))).toBeNull();
  });

  it('offers a flow that adds no container none, and the plantings it has left', () => {
    expect(roomForAPlant(gardenCaps([oneRowOf(1)], FREE))).toEqual({
      containers: 0,
      plantings: 9,
    });
  });
});

describe('ticking one more crop', () => {
  const TEN = Array.from({ length: 10 }, (_, index) => `crop-${String(index)}`);

  it('is refused once the plan has room for no more', () => {
    expect(plantingRoomIsSpent(TEN, 10)).toBe(true);
    expect(refusesPick(TEN, 'radish', 10)).toBe(true);
  });

  it('is never refused for a crop already ticked, so unticking always works', () => {
    expect(refusesPick(TEN, 'crop-0', 10)).toBe(false);
  });

  it('is never refused where the plan sets no ceiling', () => {
    expect(plantingRoomIsSpent(TEN, null)).toBe(false);
    expect(refusesPick(TEN, 'radish', null)).toBe(false);
  });

  it('is allowed while there is still room', () => {
    expect(refusesPick(TEN.slice(0, 9), 'radish', 10)).toBe(false);
  });
});
