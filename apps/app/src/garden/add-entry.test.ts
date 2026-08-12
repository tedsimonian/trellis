import { describe, expect, it } from 'vitest';

import { drawsSpaceCards, drawsSpaceRow } from './add-entry';
import type { SpaceRung } from './scale';

/**
 * The row under the plot, which is the one way into adding a space.
 *
 * The rung that draws it is with the captain, so nothing here pins which rungs
 * answer true. What is pinned is the pair of rules that has to hold whichever
 * way that goes, because a wrong answer to either draws a row with nothing in it
 * or a card with no row to sit on.
 */

/** Every rung of the ladder, so no case is left unasked. */
const RUNGS: readonly SpaceRung[] = ['single', 'carousel', 'index', 'searchableIndex'];

describe('the row that adds a space', () => {
  it.each(RUNGS)('never draws a space card without a row to sit on at %s', (rung) => {
    if (drawsSpaceCards(rung)) expect(drawsSpaceRow(rung)).toBe(true);
  });

  it('draws the row on the rung the design system puts the switcher on', () => {
    // Two or three spaces. `garden-plot.html` says the add card is the last card
    // in the carousel, so wherever the carousel is drawn the way in exists.
    expect(drawsSpaceRow('carousel')).toBe(true);
    expect(drawsSpaceCards('carousel')).toBe(true);
  });

  it('draws no row at all once the garden opens on its index', () => {
    // Four spaces upward the carousel row would scroll, so the ladder replaces
    // it with the index. The way in comes back with whatever the captain settles
    // for that screen, not by leaving an orphaned row behind.
    expect(drawsSpaceRow('index')).toBe(false);
    expect(drawsSpaceRow('searchableIndex')).toBe(false);
  });
});
