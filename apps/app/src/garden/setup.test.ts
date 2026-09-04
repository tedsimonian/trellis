import { defaultUnitPreferences, withSupplyMark, type GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { LETS_GO_TO_SETUP, STILL_TO_SET_UP } from './copy';
import { cropOf, cropsOf, gardenSpaceOf } from './garden.test-helper';
import { setupCall, setupScreen } from './setup';

/**
 * Setting a space up, which is one control and the screen behind it.
 *
 * The captain's playtest of 3 September 2026 refused the list of everything
 * outstanding on the space itself: "just have simple CTA's that will say let's
 * go to setup instead of showing a huge list of things that they need to do".
 * So what this file holds is that the control and the screen are one reading of
 * one bed. The list itself did not change and is proved in `spec.test.ts`; what
 * is new is that the control stands exactly while the screen behind it still has
 * something owed on it, because one count decides both.
 */

const METRIC = defaultUnitPreferences('DE');

const CROPS = cropsOf([cropOf('radish', 'Radish', 'root'), cropOf('basil', 'Basil', 'herb')]);

/** A bed with two crops in it, neither of them answered for. */
const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [{ id: 'bed' }],
  plantings: [
    { id: 'radishes', container: 'bed', crop: 'radish', quantity: 4 },
    { id: 'basil', container: 'bed', crop: 'basil', quantity: 2 },
  ],
});

/**
 * The same bed with the gardener having said they have what one plant needs.
 *
 * @param plantingId - Which plant is answered for.
 * @returns The space.
 */
function answeredFor(plantingId: string): GardenSpace {
  return {
    ...SPACE,
    plantings: SPACE.plantings.map((planting) =>
      planting.id === plantingId ? withSupplyMark(planting, 'container', 'have_it') : planting,
    ),
  };
}

/**
 * The same bed with every plant in it answered for.
 *
 * @returns The space.
 */
function answeredThroughout(): GardenSpace {
  return {
    ...SPACE,
    plantings: SPACE.plantings.map((planting) => withSupplyMark(planting, 'container', 'have_it')),
  };
}

describe('setupCall', () => {
  it("says the captain's own words, and says under them that setting up is unfinished", () => {
    const outstanding = 3;
    expect(setupCall(outstanding)).toStrictEqual({
      label: LETS_GO_TO_SETUP,
      caption: STILL_TO_SET_UP,
    });
  });

  it('draws no control at all where the bed has nothing outstanding', () => {
    // A control that leads to a screen with nothing on it is a control that
    // does not behave, which is the rule a mark promising a destination already
    // keeps. What the plants are standing in is still readable from the bed's
    // own settings.
    expect(setupCall(0)).toBeNull();
  });

  it('is one control however much of the bed is waiting', () => {
    // The whole of what the captain asked for: the screen does not grow a
    // control as the work does, so a bed of one outstanding group and a bed of
    // twelve are the same one press under the same one sentence.
    const aBedful = 12;
    expect(setupCall(1)).toStrictEqual(setupCall(aBedful));
  });
});

describe('setupScreen', () => {
  it('carries one card per group, in the order the gardener added them', () => {
    const screen = setupScreen(SPACE, CROPS, METRIC);

    expect(screen.spaceId).toBe('back-beds');
    expect(screen.name).toBe('Back beds');
    expect(screen.specs.map((spec) => spec.plantingId)).toStrictEqual(['radishes', 'basil']);
  });

  it('carries the control exactly while a card on the screen is still owed something', () => {
    // One count rather than two. The control on the space is built from
    // `outstandingCount` over these same cards, so a bed can never lead a
    // gardener to a screen with nothing left on it to answer, and can never go
    // quiet about a screen that still has something owed.
    const waiting = setupScreen(SPACE, CROPS, METRIC);
    const settled = setupScreen(answeredThroughout(), CROPS, METRIC);

    expect(waiting.outstanding).toBe(waiting.specs.length);
    expect(setupCall(waiting.outstanding)).not.toBeNull();

    expect(settled.specs).toHaveLength(2);
    expect(settled.outstanding).toBe(0);
    expect(setupCall(settled.outstanding)).toBeNull();
  });

  it('counts an answered group off, and leaves its card on the screen', () => {
    // The card stays because the screen is where a gardener reads what a plant
    // is standing in, whichever way they answered; it is the count that moves.
    const screen = setupScreen(answeredFor('radishes'), CROPS, METRIC);

    expect(screen.specs).toHaveLength(2);
    expect(screen.outstanding).toBe(1);
  });

  it('has nothing to say about a bed the gardener has chosen nothing for', () => {
    const bare = gardenSpaceOf({ id: 'bare', name: 'Bare', containers: [{ id: 'bed' }] });
    const screen = setupScreen(bare, CROPS, METRIC);

    expect(screen.specs).toStrictEqual([]);
    expect(setupCall(screen.outstanding)).toBeNull();
  });
});
