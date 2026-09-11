import { containerCount } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf } from './garden.test-helper';
import { spaceRung } from './scale';

/**
 * The ladder, at the exact counts the design system states.
 *
 * Every one of these is a boundary and every boundary is asserted from both
 * sides, because the whole value of stating a count rather than a judgement is
 * that the surface changes at the same point for everyone.
 *
 * The container ladder was measured here too, along with the width one card of
 * the switcher was derived to, and both went with the drawing on 3 September
 * 2026: a rung saying how a scene draws its containers, and a card width holding
 * a row of drawn cards to exactly four, are each an answer about a picture this
 * tab no longer draws.
 *
 * The switcher rung itself went on 11 September 2026, so there are three rungs
 * where there were four and the boundary between two and three spaces is gone.
 */

describe('spaceRung', () => {
  it('keeps a garden of one on the space itself', () => {
    expect(spaceRung(0)).toBe('single');
    expect(spaceRung(1)).toBe('single');
  });

  it('opens on the overview from two spaces up', () => {
    // The captain's playtest of 11 September 2026: clicking the Garden tab shows
    // an overview of every space as cards, and only a garden of one is taken
    // straight to its bed. So two is the first count with an overview and there
    // is no rung between it and the one below.
    expect(spaceRung(2)).toBe('index');
    expect(spaceRung(3)).toBe('index');
    expect(spaceRung(4)).toBe('index');
    expect(spaceRung(11)).toBe('index');
  });

  it('calls the index large from twelve, where it needs finding as well as reading', () => {
    // The rung is named for the index it draws and not for the search the
    // design system asks for at this count, because that search is undrawn.
    expect(spaceRung(12)).toBe('largeIndex');
    expect(spaceRung(40)).toBe('largeIndex');
  });
});

describe('the count the ladder rungs are read against', () => {
  // `containerCount` lives in `@trellis/domain` because the free tier's own
  // ceiling reads it too, and the captain's reasoning for that figure is that
  // the ladder and the ceiling count the same things.
  it('counts containers and not container records', () => {
    const space = gardenSpaceOf({
      id: 'space',
      containers: [{ id: 'bed' }, { id: 'bags', kind: 'grow_bag', quantity: 3 }],
    });
    expect(containerCount(space)).toBe(4);
  });
});
