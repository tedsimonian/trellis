import { describe, expect, it } from 'vitest';

import { drawsSpaceCards, drawsSpaceRow } from './add-entry';
import type { SpaceRung } from './scale';

/**
 * The row under the plot, which is the one way into adding a space.
 *
 * The count it starts at was settled on 13 August 2026 and both cards now say
 * the same thing, so the rungs are pinned here rather than left open. What each
 * case protects is a shape a wrong answer would draw: a row with nothing in it,
 * a card with no row to sit on, or a garden nobody can add a second space to.
 */

/** Every rung of the ladder, so no case is left unasked. */
const RUNGS: readonly SpaceRung[] = ['single', 'carousel', 'index', 'searchableIndex'];

describe('the row that adds a space', () => {
  it.each(RUNGS)('never draws a space card without a row to sit on at %s', (rung) => {
    if (drawsSpaceCards(rung)) expect(drawsSpaceRow(rung)).toBe(true);
  });

  it('draws the row at one space, holding the add card by itself', () => {
    // `garden-plot.html`: the row is drawn from one space, and it is the whole
    // of the way in. No card is drawn for the space itself, because it is
    // already the whole screen above the row.
    expect(drawsSpaceRow('single')).toBe(true);
    expect(drawsSpaceCards('single')).toBe(false);
  });

  it('draws the row on the rung the design system puts the switcher on', () => {
    // Two or three spaces. The add card is the last card in the carousel, so
    // wherever the carousel is drawn the way in exists.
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
