import { tokens } from '@trellis/design-tokens';
import { containerCount } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf } from './garden.test-helper';
import { carouselCardWidth, carouselThumbWidth, containerRung, spaceRung } from './scale';

/**
 * The ladder, at the exact counts the design system states.
 *
 * Every one of these is a boundary and every boundary is asserted from both
 * sides, because the whole value of stating a count rather than a judgement is
 * that the surface changes at the same point for everyone.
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

  it('needs search from twelve', () => {
    expect(spaceRung(12)).toBe('searchableIndex');
    expect(spaceRung(40)).toBe('searchableIndex');
  });
});

describe('containerRung', () => {
  it('draws one to six containers at full size', () => {
    expect(containerRung(1)).toBe('full');
    expect(containerRung(6)).toBe('full');
  });

  it('scales seven to twelve', () => {
    expect(containerRung(7)).toBe('scaled');
    expect(containerRung(12)).toBe('scaled');
  });

  it('shortlists from thirteen, where a glyph would fall under its floor', () => {
    expect(containerRung(13)).toBe('asking');
    expect(containerRung(30)).toBe('asking');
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

describe('carouselCardWidth', () => {
  /** The frame the design system draws the carousel in. */
  const DESIGN_ROW = 348;

  it('lands on the width the design system drew, on the frame it drew it in', () => {
    expect(carouselCardWidth(DESIGN_ROW)).toBe(73);
    expect(carouselThumbWidth(carouselCardWidth(DESIGN_ROW))).toBe(57);
  });

  it('fits exactly four cards on any row, which is what the first rung rests on', () => {
    for (const row of [320, 348, 375, 412, 480]) {
      const card = carouselCardWidth(row);
      const CARDS = 4;
      const used = card * CARDS + tokens.touch.gap * (CARDS - 1) + tokens.space.md * 2;
      expect(used).toBeCloseTo(row);
    }
  });
});
