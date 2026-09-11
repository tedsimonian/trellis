import {
  FREE_GARDEN_SPACES,
  MVP_ALLOWANCES,
  PLAN_ALLOWANCES,
  type GardenSpace,
  type PlanAllowances,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { drawsAddSpaceRow } from '../garden/add-entry';
import { cropOf, cropsOf, gardenSpaceOf } from '../garden/garden.test-helper';
import { plantTally } from '../garden/planting';
import { spaceRung } from '../garden/scale';
import {
  gardenCaps,
  heldFromAddingAContainer,
  heldFromAddingAPlant,
  heldFromAddingASpace,
  plantingRoomIsSpent,
  refusesPick,
  roomForAContainer,
  roomForAFirstGarden,
  roomForAPlant,
  roomForAnotherSpace,
} from './caps';
import { CURRENT_ALLOWANCES, CURRENT_TIER } from './plan';

/**
 * What a plan lets the gardener add next, and the one thing this must never do:
 * count a row of thirty radishes as thirty plantings.
 *
 * Two plans are put through the same code here and both matter. `FREE` is the
 * captain's own table and every block that reads it proves the entitlement is
 * still built, still enforced where it is given figures, and one word away from
 * being in force again. `CURRENT_ALLOWANCES` is what the app actually measures
 * against while the MVP is being tested, which is nothing at all, and the block
 * that reads it walks a garden well past all three of the old figures.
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
  it('is no plan at all while the MVP is being tested', () => {
    // The tier is unchanged and is still the free one, because nothing in the
    // product can put a gardener on another. What moved on 18 August 2026 is
    // that its figures are not in force; `MVP_ALLOWANCES` carries the reason.
    expect(CURRENT_TIER).toBe('free');
    expect(CURRENT_ALLOWANCES).toBe(MVP_ALLOWANCES);
  });

  it('meters none of the three counts, so none of them can ever be reached', () => {
    expect(CURRENT_ALLOWANCES.garden).toEqual({
      spaces: null,
      containers: null,
      plantings: null,
    });
  });
});

describe('the two counts, on a real garden', () => {
  const THIRTY_IN_A_ROW = oneRowOf(30);

  it('counts one planting where the drawing counts thirty plants', () => {
    expect(gardenCaps([THIRTY_IN_A_ROW], FREE).plantings.held).toBe(1);
    expect(plantTally(THIRTY_IN_A_ROW, CROPS).planted).toBe(30);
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

  // The figure was tied to the container ladder here until 3 September 2026, on
  // the captain's own reasoning that a free garden is always drawn in the
  // simplest form that ladder has. The ladder went with the drawing that day, so
  // there is nothing left for the ceiling to be inside: what the plan holds is
  // now a claim about the plan alone.
});

describe('the way in to adding a space, now that no plan stops one', () => {
  /**
   * The ladder `FREE_GARDEN_SPACES` was derived from, kept under test.
   *
   * The domain package cannot import the app, so the figure carries its reason
   * in prose there and is proved here, which is the one place both halves are
   * on the same side of the fence. It was chosen as the last count at which the
   * add card is drawn, so that the refusal a gardener met at the cap was
   * reachable by pressing the real control.
   *
   * **That derivation is retired, and this is what is left of it.** The garden
   * index gained a way in of its own on 22 August 2026 and the captain's
   * playtest of 11 September 2026 made the overview the shape every garden of
   * two or more opens on, with the card that adds a space among the cards that
   * open one. So the count the way in used to end at no longer exists, and the
   * figure rests on the cost model alone. `garden/screen.test.ts` is where the
   * invariant that replaced it lives, at ten counts from nought to forty.
   */
  it('draws the row under the space on the one rung that opens on a space', () => {
    expect(drawsAddSpaceRow(spaceRung(1))).toBe(true);
  });

  it('hands the way in to the overview one count above that, rather than losing it', () => {
    // Two spaces up the tab opens on the overview, so the row is gone and the
    // card among the cards is what adds a space. The wall this used to name at
    // `FREE_GARDEN_SPACES + 1` is therefore no longer anywhere on the ladder.
    for (let spaces = 2; spaces <= FREE_GARDEN_SPACES + 1; spaces += 1) {
      expect(drawsAddSpaceRow(spaceRung(spaces))).toBe(false);
      expect(spaceRung(spaces)).not.toBe('single');
    }
  });
});

describe('a garden past every figure the free plan holds', () => {
  /**
   * How many spaces, and how much is in each one.
   *
   * Each is past the figure the free plan holds for it rather than on it, so a
   * rule that was wrong by one would still be caught, and the first test below
   * reads the captain's own table to prove all three really are past it. That
   * is why nothing here is derived from those figures: a fixture that moved
   * with the table would keep passing on the day one of them changed.
   */
  const SPACES = 5;
  const BAGS_IN_EACH = 5;
  const SOWINGS_IN_EACH = 12;

  /** The garden itself, which is 5 spaces, 25 containers and 60 sowings. */
  const BIG: readonly GardenSpace[] = Array.from({ length: SPACES }, (_, space) =>
    gardenSpaceOf({
      id: `space-${String(space)}`,
      containers: [{ id: `bags-${String(space)}`, kind: 'grow_bag', quantity: BAGS_IN_EACH }],
      plantings: Array.from({ length: SOWINGS_IN_EACH }, (_, row) => ({
        id: `row-${String(space)}-${String(row)}`,
        container: `bags-${String(space)}`,
        crop: 'radish',
      })),
    }),
  );

  it('is over all three of them, which is what makes the rest of this mean anything', () => {
    // Read off the captain's own table rather than restated, so this stays a
    // statement about that table on the day one of its figures moves.
    const underFree = gardenCaps(BIG, FREE);
    expect(underFree.spaces.reached).toBe(true);
    expect(underFree.containers.reached).toBe(true);
    expect(underFree.plantings.reached).toBe(true);
  });

  it('is stopped from growing by nothing that is in force today', () => {
    const caps = gardenCaps(BIG, CURRENT_ALLOWANCES);
    expect(heldFromAddingASpace(caps)).toBeNull();
    expect(heldFromAddingAPlant(caps)).toBeNull();
  });

  it('hands both flows no ceiling to work to, so neither states one', () => {
    // Null is what every screen reads as offer everything, and it is what keeps
    // the two sentences about a plan off the count question and the shortlist.
    const caps = gardenCaps(BIG, CURRENT_ALLOWANCES);
    expect(roomForAnotherSpace(caps)).toEqual({ containers: null, plantings: null });
    expect(roomForAPlant(caps)).toEqual({ containers: 0, plantings: null });
  });

  it('refuses no tick on the shortlist, however many are already on it', () => {
    const picks = BIG.flatMap((space) => space.plantings.map((planting) => planting.id));
    const room = roomForAPlant(gardenCaps(BIG, CURRENT_ALLOWANCES));
    expect(plantingRoomIsSpent(picks, room.plantings)).toBe(false);
    expect(refusesPick(picks, 'radish', room.plantings)).toBe(false);
  });

  it('gives a first garden no ceiling either, which is what setting up reads', () => {
    expect(roomForAFirstGarden(CURRENT_ALLOWANCES)).toEqual({
      containers: null,
      plantings: null,
    });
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

describe('what stops a gardener adding a container', () => {
  /** A garden of one bed holding one group of that many grow bags. */
  function bagsOf(bags: number) {
    return gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'bag', kind: 'grow_bag', quantity: bags }],
    });
  }

  it('is the container ceiling, once a free garden holds every container it may', () => {
    const ceiling = FREE.garden.containers ?? 0;
    expect(heldFromAddingAContainer(gardenCaps([bagsOf(ceiling)], FREE))).toEqual({
      cap: 'containers',
      ceiling,
    });
  });

  it('is nothing at all while the garden has room for one more', () => {
    const ceiling = FREE.garden.containers ?? 0;
    expect(heldFromAddingAContainer(gardenCaps([bagsOf(ceiling - 1)], FREE))).toBeNull();
  });

  it('is never the space count, because this flow describes no place', () => {
    // A garden at the space ceiling with a container still to spare. Adding a
    // space is refused and adding a container is not, which is the whole
    // difference between those two doors.
    const spread = Array.from({ length: FREE_GARDEN_SPACES }, (_, index) =>
      gardenSpaceOf({ id: `space-${String(index)}`, containers: [{ id: `bed-${String(index)}` }] }),
    );
    expect(heldFromAddingASpace(gardenCaps(spread, FREE))).not.toBeNull();
    expect(heldFromAddingAContainer(gardenCaps(spread.slice(0, 2), FREE))).toBeNull();
  });

  it('is never the planting count either, because a container is described empty', () => {
    // Every planting the free plan holds, standing in one container of three.
    // What grows in a bed is added from the bed's own control afterwards, so
    // this flow spends none of that count.
    const full = gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'bed' }],
      plantings: Array.from({ length: FREE.garden.plantings ?? 0 }, (_, index) => ({
        id: `row-${String(index)}`,
        container: 'bed',
        crop: 'radish',
        quantity: 1,
      })),
    });
    expect(heldFromAddingAPlant(gardenCaps([full], FREE))).not.toBeNull();
    expect(heldFromAddingAContainer(gardenCaps([full], FREE))).toBeNull();
  });

  it('is nothing at all on a plan that sets no ceiling, which is every plan today', () => {
    expect(heldFromAddingAContainer(gardenCaps([bagsOf(40)], CURRENT_ALLOWANCES))).toBeNull();
  });

  it('offers a flow that adds no planting none, and the containers it has left', () => {
    expect(roomForAContainer(gardenCaps([oneRowOf(1)], FREE))).toEqual({
      containers: (FREE.garden.containers ?? 0) - 1,
      plantings: 0,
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
