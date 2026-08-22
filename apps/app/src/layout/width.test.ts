import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { SCENE_ASPECT } from '../garden/plot';
import {
  bandFor,
  containerWidth,
  contentRegion,
  gutterWidth,
  proseMeasure,
  railBeside,
  sceneWidth,
} from './width';
import {
  FLOOR,
  REFERENCE_PHONE,
  UNFOLDED_LANDSCAPE,
  UNFOLDED_PORTRAIT,
} from './widths.test-helper';

describe('the three bands', () => {
  it('adopts Android’s own boundaries, at both ends of each', () => {
    expect(FLOOR).toBe(tokens.layout.bandNarrowFrom);
    expect(bandFor(FLOOR)).toBe('narrow');
    expect(bandFor(tokens.layout.bandMediumFrom - 1)).toBe('narrow');
    expect(bandFor(tokens.layout.bandMediumFrom)).toBe('medium');
    expect(bandFor(tokens.layout.bandWideFrom - 1)).toBe('medium');
    expect(bandFor(tokens.layout.bandWideFrom)).toBe('wide');
  });

  it('puts both of the captain’s unfolded orientations in the same band', () => {
    expect(bandFor(UNFOLDED_PORTRAIT)).toBe('medium');
    expect(bandFor(UNFOLDED_LANDSCAPE)).toBe('medium');
  });
});

describe('the navigation rail', () => {
  it('is not drawn on a phone', () => {
    expect(railBeside(FLOOR)).toBe(false);
    expect(railBeside(REFERENCE_PHONE)).toBe(false);
  });

  it('is drawn from the medium band up, in both orientations', () => {
    expect(railBeside(tokens.layout.bandMediumFrom)).toBe(true);
    expect(railBeside(UNFOLDED_PORTRAIT)).toBe(true);
    expect(railBeside(UNFOLDED_LANDSCAPE)).toBe(true);
  });

  it('is the only thing that takes width off the content region', () => {
    expect(contentRegion(REFERENCE_PHONE)).toBe(REFERENCE_PHONE);
    expect(contentRegion(UNFOLDED_PORTRAIT)).toBe(UNFOLDED_PORTRAIT - tokens.layout.navRailWidth);
  });
});

/**
 * Every width `foundations-screen-size.html` publishes a figure for, as a
 * table.
 *
 * One row per window width, so a change to any one of the four figures behind
 * them fails here rather than drifting: the gutter, the container floor, the
 * rail's width and the scene's own inset. Each row states what the card states
 * and the derivation is in the comment beside it.
 */
const WIDTHS: readonly {
  readonly window: number;
  readonly what: string;
  readonly region: number;
  readonly container: number;
  readonly gutter: number;
}[] = [
  // The captain's unfolded panel. 707 - 80 rail - 20 - 20 = 587, which is the
  // drawing the decision changed: it used to be a 372dp column with 127.5dp of
  // bare canvas down each side.
  {
    window: UNFOLDED_PORTRAIT,
    what: 'the unfolded panel',
    region: 627,
    container: 587,
    gutter: 20,
  },
  // The same panel rotated, which is the widest window the app is checked at.
  {
    window: UNFOLDED_LANDSCAPE,
    what: 'the same panel rotated',
    region: 743,
    container: 703,
    gutter: 20,
  },
  // The medium band's own floor, which the rail card states from the other end:
  // 600 - 80 leaves 520 and a container of 480.
  {
    window: tokens.layout.bandMediumFrom,
    what: 'the medium band’s floor',
    region: 520,
    container: 480,
    gutter: 20,
  },
  // The phone every card in the design system was drawn at. 372 has not moved
  // and has changed job: it is a consequence of two gutters rather than a cap.
  {
    window: REFERENCE_PHONE,
    what: 'the reference phone',
    region: 412,
    container: 372,
    gutter: 20,
  },
  // The width floor. 320 clears `layout.containerMin` by 20, which is exactly
  // one gutter, so the narrowest screen the product is offered on holds the
  // narrowest container it draws with one gutter to spare.
  { window: FLOOR, what: 'the width floor', region: 360, container: 320, gutter: 20 },
  // Where the container reaches its floor and the gutter starts giving.
  { window: 340, what: 'where the floor bites', region: 340, container: 300, gutter: 20 },
  // Between 340 and 300 the container holds and the gutter absorbs it all.
  { window: 320, what: 'a split-screen window', region: 320, container: 300, gutter: 10 },
  // At 300 the gutter is gone entirely and the container is the whole window.
  { window: 300, what: 'the container floor itself', region: 300, container: 300, gutter: 0 },
];

describe('the width a container takes', () => {
  it.each(WIDTHS)(
    'draws $container inside $region at $window, $what',
    ({ window, region, container, gutter }) => {
      expect(contentRegion(window)).toBe(region);
      expect(containerWidth(window)).toBe(container);
      expect(gutterWidth(window)).toBe(gutter);
    },
  );

  it('leaves no bare canvas beside it, at any width', () => {
    for (const { window, container, gutter } of WIDTHS) {
      expect(container + gutter * 2).toBe(contentRegion(window));
    }
  });

  it('never draws under the floor the widest kicker needs', () => {
    for (const { window } of WIDTHS) {
      expect(containerWidth(window)).toBeGreaterThanOrEqual(tokens.layout.containerMin);
    }
  });

  it('stands past the glass rather than shrinking under a 300dp window', () => {
    // Narrower than anything the design system has drawn, and only split screen
    // and a freeform window can produce it. The container holds and the gutter
    // has nothing left to give.
    expect(containerWidth(280)).toBe(tokens.layout.containerMin);
    expect(gutterWidth(280)).toBe(0);
  });
});

describe('the prose measure', () => {
  it('is the one thing that stops growing', () => {
    expect(proseMeasure(containerWidth(UNFOLDED_PORTRAIT))).toBe(tokens.layout.proseMeasureMax);
    expect(proseMeasure(containerWidth(tokens.layout.bandMediumFrom))).toBe(
      tokens.layout.proseMeasureMax,
    );
  });

  it('leaves the rest of a 587dp container to whatever sits beside the words', () => {
    const container = containerWidth(UNFOLDED_PORTRAIT);
    expect(container - proseMeasure(container)).toBe(127);
  });

  it('never reaches a container narrower than the measure', () => {
    // Every phone width. The cap exists for the medium band and does nothing on
    // the screens every design card was drawn at.
    expect(proseMeasure(containerWidth(REFERENCE_PHONE))).toBe(372);
    expect(proseMeasure(containerWidth(FLOOR))).toBe(320);
  });

  it('is 62 characters of the reading step, which is where 460 came from', () => {
    // The mean advance of `bodyLarge` over 2,242 characters of real product
    // prose, measured in Roboto on 17 August 2026. 62 x 7.4133 = 459.62, which
    // lands on the four point step at 460.
    const MEAN_ADVANCE = 7.4133;
    const spent = tokens.layout.maxMeasureChars * MEAN_ADVANCE;
    expect(tokens.layout.proseMeasureMax - spent).toBeLessThan(1);
  });
});

describe('a drawn scene', () => {
  it('fills the content region less its own inset, and grows past 388', () => {
    expect(sceneWidth(UNFOLDED_PORTRAIT)).toBe(603);
    expect(sceneWidth(REFERENCE_PHONE)).toBe(tokens.layout.drawnBoxMinWidth);
  });

  it('is as tall as its width makes it, and never a constant', () => {
    // 348 by 230 is the scene's own coordinate space, so the height follows the
    // width at every width. The reference phone is unchanged from what the
    // product already draws.
    expect(sceneWidth(REFERENCE_PHONE) / SCENE_ASPECT).toBeCloseTo(256.44, 2);
    expect(sceneWidth(UNFOLDED_PORTRAIT) / SCENE_ASPECT).toBeCloseTo(398.53, 2);
  });

  it('sits under the plant floor on every screen narrower than the reference phone', () => {
    // `layout.drawnBoxMinWidth` is a floor on how small a plant may be drawn
    // rather than a cap on the box, so the box itself still follows the window.
    // What happens under it is the shortlist `garden-scale.html` specifies.
    expect(sceneWidth(FLOOR)).toBeLessThan(tokens.layout.drawnBoxMinWidth);
    expect(sceneWidth(FLOOR)).toBe(336);
  });

  it('is wider than the container, because a picture is looked at rather than read', () => {
    // Both are the same region less an inset each side, so the difference is
    // twice what a gutter spends over `space.sm`, at every width the gutter is
    // still whole at. Once the container has reached its floor it is the
    // container that stands past the gutters and the scene keeps its own inset.
    const OVER_THE_SCENE_INSET = (tokens.layout.screenGutter - tokens.space.sm) * 2;
    for (const { window, container } of WIDTHS) {
      if (container === tokens.layout.containerMin) continue;
      expect(sceneWidth(window) - containerWidth(window)).toBe(OVER_THE_SCENE_INSET);
    }
  });
});

/**
 * The two figures the diary's own lane depends on, which no other module owns.
 *
 * The date lane is `layout.spineGutter` measured from the screen edge, and
 * `ui/diary-entry.tsx` builds the same distance from the other side. The two
 * have to agree or the date stops sitting beside the entry it dates.
 */
describe('the diary entry beside its date lane', () => {
  it('spends the gutter, a date margin and a gap on the lane', () => {
    expect(tokens.layout.screenGutter + tokens.space.xl + tokens.space.md).toBe(
      tokens.layout.spineGutter,
    );
  });

  it('leaves the entry the container less the lane, and it fills now', () => {
    const entry = (width: number): number =>
      containerWidth(width) - (tokens.layout.spineGutter - tokens.layout.screenGutter);
    expect(entry(UNFOLDED_PORTRAIT)).toBe(539);
    expect(entry(REFERENCE_PHONE)).toBe(324);
    expect(entry(FLOOR)).toBe(272);
  });
});
