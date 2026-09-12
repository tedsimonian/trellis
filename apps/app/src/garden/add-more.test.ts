import type { GardenSpace } from '@trellis/domain';
import { capacityFor, type Capacity } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { ADDING_OPENS_AT, addMoreForm } from './add-more';
import {
  crowdedHereLine,
  noCountForTheDepthLine,
  noCountForTheKindLine,
  noRoomHereLine,
  PLANT_HERE_ANYWAY,
  roomHereLine,
} from './copy';
import type { Garden } from './garden';
import { cropsOf, curatedCrop, gardenSpaceOf, SEEDED_CLIMATE } from './garden.test-helper';
import { GROUP_FLOOR } from './group';

/**
 * What the container makes of a gardener adding more.
 *
 * The form behind `Add more`, built on 11 September 2026 because the captain
 * asked for a button and a form rather than a stepper, and for that form to say
 * "if adding more may cause issues with the current container or not".
 *
 * Every bed here is a real container through the real schema and every crop is a
 * curated record read out of the catalogue by slug, because the whole claim this
 * file makes is that the sentence a gardener reads is `capacityFor`'s own
 * judgement said in words. So no figure is typed in: each expected number is
 * read back off that same judgement in the test that uses it, and what the
 * fixtures state is the shape of the bed rather than the answer about it.
 */

/** Every record these beds plant, read out of the real catalogue. */
const CROPS = cropsOf([
  curatedCrop('carrot'),
  curatedCrop('cherry-tomato'),
  curatedCrop('radish'),
  curatedCrop('watermelon'),
]);

/** A bed the shape of the seeded garden's own: 340 litres over 30 cm of depth. */
const ROOMY = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'first', label: 'The first bed' }],
  plantings: [{ id: 'radishes', container: 'first', crop: 'radish', quantity: 4 }],
});

/** The same bed at 16 litres, which is a few radishes of ground and no more. */
const TIGHT = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'first', label: 'The first bed', volumeL: 16 }],
  plantings: [{ id: 'radishes', container: 'first', crop: 'radish', quantity: 4 }],
});

/** That same small bed with every plant it has ground for already standing in it. */
const FULL = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'first', label: 'The first bed', volumeL: 16 }],
  plantings: [{ id: 'radishes', container: 'first', crop: 'radish', quantity: 5 }],
});

/** A tray on a sill, which is a kind of thing a carrot's own record does not name. */
const TRAY = gardenSpaceOf({
  id: 'sill',
  name: 'The sill',
  exposure: 'indoor',
  containers: [{ id: 'tray', kind: 'windowsill_tray', label: 'The tray on the sill' }],
  plantings: [{ id: 'carrots', container: 'tray', crop: 'carrot', quantity: 1 }],
});

/** A bed of ordinary depth holding the crop that asks for twice it. */
const SHALLOW = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'first', label: 'The first bed' }],
  plantings: [{ id: 'melons', container: 'first', crop: 'watermelon', quantity: 1 }],
});

/** One bed of two crops, which is the garden a share is counted over. */
const SHARED = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'first', label: 'The first bed' }],
  plantings: [
    { id: 'radishes', container: 'first', crop: 'radish', quantity: 4 },
    { id: 'tomatoes', container: 'first', crop: 'cherry-tomato', quantity: 1 },
  ],
});

/**
 * The garden one of those beds stands in.
 *
 * @param space - The bed.
 * @returns The garden, carrying every curated record these beds plant.
 */
function gardenAround(space: GardenSpace): Garden {
  return { spaces: [space], crops: CROPS, climate: SEEDED_CLIMATE };
}

/**
 * What the bed's own container really holds of a crop.
 *
 * Read through the one judgement the form reads, so an expectation here is the
 * same answer stated twice rather than a second opinion about the same bed.
 *
 * @param space - The bed, whose first container is the one under test.
 * @param slug - The crop.
 * @param sharing - How many crops the container is divided between.
 * @returns The judgement.
 */
function capacityIn(space: GardenSpace, slug: string, sharing: number): Capacity {
  const container = space.containers[0];
  if (container === undefined) throw new Error('The fixture states no container.');
  return capacityFor({ container, crop: curatedCrop(slug), sharing });
}

describe('addMoreForm', () => {
  it('opens on the smallest thing a gardener can ask to add', () => {
    // One, which is the floor the stepper it replaces stopped at. Adding nought
    // is not adding, so it is unreachable rather than refused.
    expect(ADDING_OPENS_AT).toBe(GROUP_FLOOR);
  });

  it('says where the plant is, how many stand there, and what would be left', () => {
    const judged = capacityIn(ROOMY, 'radish', 1);
    const room = judged.count - 4;

    expect(addMoreForm(ROOMY, gardenAround(ROOMY), 'radishes', 1)).toStrictEqual({
      spaceId: 'back-beds',
      plantingId: 'radishes',
      cropName: curatedCrop('radish').common_name,
      spaceName: 'Back beds',
      containerLabel: 'The first bed',
      standing: 4,
      adding: 1,
      note: { hue: 'rest', mark: 'leaf', sentence: roomHereLine(room, 5, judged.basis) },
    });
  });

  it('says that many will not fit, and lets the gardener add them anyway', () => {
    const judged = capacityIn(TIGHT, 'radish', 1);
    const room = judged.count - 4;
    // The bed really is tighter than the ask, which is what this case is about:
    // a curation that widened the radish would otherwise move this quietly onto
    // the arm above.
    expect(room).toBe(1);

    const note = addMoreForm(TIGHT, gardenAround(TIGHT), 'radishes', 2)?.note;

    expect(note).toStrictEqual({
      hue: 'due',
      mark: 'alert',
      sentence: crowdedHereLine(room, 6, judged.basis),
    });
    // A warning is never a refusal, and the sentence itself says so.
    expect(note?.sentence).toContain(PLANT_HERE_ANYWAY);
  });

  it('says there is no room left, and lets the gardener add anyway', () => {
    const judged = capacityIn(FULL, 'radish', 1);
    expect(judged.count - 5).toBe(0);

    const note = addMoreForm(FULL, gardenAround(FULL), 'radishes', 1)?.note;

    expect(note).toStrictEqual({
      hue: 'due',
      mark: 'alert',
      sentence: noRoomHereLine(6, judged.basis),
    });
    expect(note?.sentence).toContain(PLANT_HERE_ANYWAY);
  });

  it('cannot count where the crop does not go in this kind of thing at all', () => {
    // The material gate. The tray is deep enough for a carrot, so what refuses
    // it is the kind of thing it is, and the form withholds the figure rather
    // than saying how many of something fit somewhere it will not grow.
    const judged = capacityIn(TRAY, 'carrot', 1);
    expect(judged.conditions.material).toBe('unmet');
    expect(judged.conditions.depth).toBe('met');

    expect(addMoreForm(TRAY, gardenAround(TRAY), 'carrots', 1)?.note).toStrictEqual({
      hue: 'due',
      mark: 'alert',
      sentence: noCountForTheKindLine(curatedCrop('carrot').common_name),
    });
  });

  it('cannot count where the bed is not deep enough for the crop', () => {
    // The depth gate, said apart from the material one, because a gardener who
    // can read which of the two is wrong can do something about one of them.
    const judged = capacityIn(SHALLOW, 'watermelon', 1);
    expect(judged.conditions.material).toBe('met');
    expect(judged.conditions.depth).toBe('unmet');

    expect(addMoreForm(SHALLOW, gardenAround(SHALLOW), 'melons', 1)?.note).toStrictEqual({
      hue: 'due',
      mark: 'alert',
      sentence: noCountForTheDepthLine(curatedCrop('watermelon').common_name),
    });
  });

  it('divides the container between the crops standing in it', () => {
    const judged = capacityIn(SHARED, 'radish', 2);
    const shared = judged.count;
    // Two crops in one bed are two halves of it, so the share is really smaller
    // than the whole and the form is reading the bed rather than the planting.
    expect(shared).toBeLessThan(capacityIn(SHARED, 'radish', 1).count);

    expect(addMoreForm(SHARED, gardenAround(SHARED), 'radishes', 1)?.note.sentence).toBe(
      roomHereLine(shared - 4, 5, judged.basis),
    );
  });

  it('answers null where the garden no longer holds the plant', () => {
    // The form is a route, so it can be standing when the plant under it goes.
    expect(addMoreForm(ROOMY, gardenAround(ROOMY), 'taken-out', 1)).toBeNull();
  });

  it('answers null where the bed no longer holds the thing it stood in', () => {
    const emptied: GardenSpace = { ...ROOMY, containers: [] };

    expect(addMoreForm(emptied, gardenAround(ROOMY), 'radishes', 1)).toBeNull();
  });

  it('answers null where the garden carries no record for the crop', () => {
    const garden: Garden = { spaces: [ROOMY], crops: cropsOf([]), climate: SEEDED_CLIMATE };

    expect(addMoreForm(ROOMY, garden, 'radishes', 1)).toBeNull();
  });
});
