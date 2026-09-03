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
 */

describe('spaceRung', () => {
  it('gives one space no switcher at all', () => {
    expect(spaceRung(0)).toBe('single');
    expect(spaceRung(1)).toBe('single');
  });

  it('switches to the carousel at two and holds it to three', () => {
    expect(spaceRung(2)).toBe('carousel');
    expect(spaceRung(3)).toBe('carousel');
  });

  it('switches to the index at four, where the carousel row would start scrolling', () => {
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
