import { describe, expect, it } from 'vitest';

import { drawsAddSpaceRow } from './add-entry';
import type { SpaceRung } from './scale';

/**
 * The row under a space, which is one of the two ways into adding another.
 *
 * The count it starts at was settled on 13 August 2026 and is unchanged: the row
 * is drawn from one space up. What moved on 11 September 2026 is everything
 * else on it, because the captain's playtest replaced the switcher with the
 * overview, so the row is the add control alone and the one rung that draws it
 * is the garden of one.
 *
 * The other way in is the card among the cards of the overview, and it is not
 * tested here because it has no condition on it: the overview draws it whenever
 * the overview is drawn. `screen.test.ts` holds the invariant the two rules add
 * up to, which is that a tab always draws one shape or the other.
 */

/** Every rung of the ladder, so no case is left unasked. */
const RUNGS: readonly SpaceRung[] = ['single', 'index', 'largeIndex'];

describe('the row that adds a space', () => {
  it('draws the row at one space, holding the add control by itself', () => {
    // `garden-plot.html`: the row is drawn from one space, and it is the whole
    // of the way in on this surface. There is nothing to switch to, because the
    // one space is already the whole screen above the row.
    expect(drawsAddSpaceRow('single')).toBe(true);
  });

  it('draws no row at all once the garden opens on its overview', () => {
    // From two spaces up the tab opens on a card per space with the add card
    // among them, so a row under the space behind it would be a second offer of
    // one flow. `ui/garden/space-index.test.tsx` proves the card is drawn and
    // `screen.test.ts` proves the tab always reaches one shape or the other.
    expect(drawsAddSpaceRow('index')).toBe(false);
    expect(drawsAddSpaceRow('largeIndex')).toBe(false);
  });

  it('draws the row on exactly one rung of the ladder', () => {
    // A sweep rather than three separate answers, so a rung added to the ladder
    // cannot quietly become a second surface offering the same flow.
    expect(RUNGS.filter(drawsAddSpaceRow)).toStrictEqual(['single']);
  });
});
