import { tokens } from '@trellis/design-tokens';
import { containerCount } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { containerWidth } from '../layout/width';
import {
  REFERENCE_PHONE,
  UNFOLDED_LANDSCAPE,
  UNFOLDED_PORTRAIT,
} from '../layout/widths.test-helper';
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
  /**
   * The tracks the row is drawn on.
   *
   * The row sits in the same block as everything else on the tab, so its track
   * is the container and never the window: the container is what the rail has
   * already been taken off. It fills, so the track grows with the screen.
   */
  const REFERENCE_TRACK = containerWidth(REFERENCE_PHONE);
  const FLOOR_TRACK = containerWidth(tokens.layout.bandNarrowFrom);

  /** The card `.spacecar button` measures in `garden-plot.html`, in dp. */
  const DESIGN_CARD_WIDTH = 79;

  /** The drawing on it, which is that card less its own padding. */
  const DESIGN_THUMB_WIDTH = 63;

  /** The same card at the floor, where the track is two gutters narrower. */
  const FLOOR_CARD_WIDTH = 66;

  it('lands on the width the design system published, on the track it published it for', () => {
    expect(REFERENCE_TRACK).toBe(372);
    expect(carouselCardWidth(REFERENCE_TRACK)).toBe(DESIGN_CARD_WIDTH);
    expect(carouselThumbWidth(carouselCardWidth(REFERENCE_TRACK))).toBe(DESIGN_THUMB_WIDTH);
  });

  it('narrows the card at the 360dp floor rather than dropping one', () => {
    expect(carouselCardWidth(FLOOR_TRACK)).toBe(FLOOR_CARD_WIDTH);
    expect(carouselCardWidth(FLOOR_TRACK)).toBeGreaterThanOrEqual(tokens.touch.min);
  });

  it('grows the card with the container, because a container fills', () => {
    // The card was held at 79 by a block capped at 412 until 17 August 2026.
    // The captain reversed that, so the row takes the width it is given and the
    // card takes a quarter of it. Fed the window rather than the container it
    // would reach 163 at 707dp, because the rail's 80 would be in the sum.
    expect(carouselCardWidth(containerWidth(UNFOLDED_PORTRAIT))).toBe(132.75);
    expect(carouselCardWidth(containerWidth(UNFOLDED_LANDSCAPE))).toBe(161.75);
  });

  it('fits exactly the visible count on any track, which is what the first rung rests on', () => {
    for (const track of [FLOOR_TRACK, REFERENCE_TRACK, 348, 480]) {
      const card = carouselCardWidth(track);
      const visible = tokens.layout.spaceCarouselVisible;
      // One gap per card rather than one per join, because the last gap is what
      // lets the peek show a fifth card's edge.
      const used = card * visible + tokens.touch.gap * visible + tokens.layout.spaceCarouselPeek;
      expect(used).toBeCloseTo(track);
    }
  });
});
