import type { GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { curatedCrop, gardenSpaceOf } from './garden.test-helper';
import { NOTHING_HERE_LOOKS_RIGHT, YOU_CAN_MOVE_IT_AGAIN } from './copy';
import { moveScreen } from './move';

/**
 * Where a plant is standing now, asked from the card that moved it.
 *
 * The captain's instruction of 24 August 2026 in two halves, and the second is
 * the one worth holding: only containers that can genuinely take the crop are
 * offered, judged by the fit rules the app already uses, **and** a bed where
 * nothing fits still lets the gardener choose. The product suggests and never
 * gates, so a list that came back empty would be the app refusing to record
 * something that has already happened in the garden.
 */

/** A tomato, which wants depth, standing in a bed deep enough for it. */
const TOMATO = curatedCrop('cherry-tomato');

/** A bed of two containers, one of which is a tray a tomato could not root in. */
const BED = gardenSpaceOf({
  id: 'space-1',
  containers: [
    { id: 'tray', kind: 'windowsill_tray', label: 'the seed tray', depthCm: 6, volumeL: 4 },
    { id: 'bed', kind: 'raised_bed', label: 'the raised bed', depthCm: 45, volumeL: 340 },
  ],
  plantings: [{ id: 'plant', container: 'tray', crop: 'cherry-tomato' }],
});

/** The plant the card is about, which is the only one in the fixture. */
function plantIn(space: GardenSpace) {
  const [planting] = space.plantings;
  if (planting === undefined) throw new Error('The fixture bed holds no plant.');
  return planting;
}

describe('moveScreen', () => {
  it('offers the containers the crop could really stand in', () => {
    const elsewhere = gardenSpaceOf({
      id: 'space-1',
      containers: [
        { id: 'tray', kind: 'windowsill_tray', label: 'the seed tray', depthCm: 6, volumeL: 4 },
        { id: 'bed', kind: 'raised_bed', label: 'the raised bed', depthCm: 45, volumeL: 340 },
      ],
      plantings: [{ id: 'plant', container: 'bed', crop: 'cherry-tomato' }],
    });
    const screen = moveScreen(elsewhere, plantIn(elsewhere), TOMATO, 'cherry tomato');

    // The tray is too shallow for a tomato and nothing is standing in it, so it
    // is left off; the bed suits, so the screen says nothing about why every
    // container is on the list, because it is not.
    expect(screen.choices.map((choice) => choice.containerId)).toStrictEqual(['bed']);
    expect(screen.reason).toBeNull();
  });

  it('keeps the container the plant is standing in on the list even where it does not suit', () => {
    // A gardener can grow a crop anywhere, so a plant really can be standing
    // somewhere its own record would not have chosen. Leaving it off would be a
    // screen asking where the plant is standing while refusing to draw the
    // answer, and the mark would go with it.
    const screen = moveScreen(BED, plantIn(BED), TOMATO, 'cherry tomato');

    expect(screen.choices).toStrictEqual([
      { containerId: 'tray', label: 'the seed tray', standing: true },
      { containerId: 'bed', label: 'the raised bed', standing: false },
    ]);
    expect(screen.reason).toBeNull();
  });

  it('names the plant in the question and promises the move can be made again', () => {
    const screen = moveScreen(BED, plantIn(BED), TOMATO, 'cherry tomato');
    expect(screen.question).toBe('Where is the cherry tomato standing now?');
    expect(screen.promise).toBe(YOU_CAN_MOVE_IT_AGAIN);
  });

  it('marks the container the plant is already in rather than leaving it off', () => {
    const inTheBed = gardenSpaceOf({
      id: 'space-1',
      containers: [
        { id: 'bed', kind: 'raised_bed', label: 'the raised bed', depthCm: 45, volumeL: 340 },
        { id: 'other', kind: 'raised_bed', label: 'the back bed', depthCm: 45, volumeL: 340 },
      ],
      plantings: [{ id: 'plant', container: 'bed', crop: 'cherry-tomato' }],
    });
    const screen = moveScreen(inTheBed, plantIn(inTheBed), TOMATO, 'cherry tomato');
    expect(screen.choices).toStrictEqual([
      { containerId: 'bed', label: 'the raised bed', standing: true },
      { containerId: 'other', label: 'the back bed', standing: false },
    ]);
  });

  it('still lets the gardener choose where nothing in the bed suits the crop', () => {
    // Two trays, both far shallower than any curated record asks for, so the
    // fit rules refuse both. The gardener can see the bed and the app cannot.
    const trays = gardenSpaceOf({
      id: 'space-1',
      containers: [
        { id: 'tray', kind: 'windowsill_tray', label: 'the seed tray', depthCm: 6, volumeL: 4 },
        { id: 'second', kind: 'windowsill_tray', label: 'the second tray', depthCm: 6, volumeL: 4 },
      ],
      plantings: [{ id: 'plant', container: 'tray', crop: 'cherry-tomato' }],
    });
    const screen = moveScreen(trays, plantIn(trays), TOMATO, 'cherry tomato');
    expect(screen.choices.map((choice) => choice.containerId)).toStrictEqual(['tray', 'second']);
    expect(screen.reason).toBe(NOTHING_HERE_LOOKS_RIGHT);
  });
});
