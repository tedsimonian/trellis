import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { CONTENT_BLOCK_MAX, bandFor, contentBlockWidth, railBeside, readingMeasure } from './width';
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

  it('never takes a dp off the block, even at the band’s own floor', () => {
    const beside = tokens.layout.bandMediumFrom - tokens.layout.navRailWidth;
    expect(beside).toBeGreaterThanOrEqual(CONTENT_BLOCK_MAX);
  });
});

describe('the block that carries the reading column', () => {
  it('is the reference phone, derived from the column and the gutter', () => {
    expect(CONTENT_BLOCK_MAX).toBe(REFERENCE_PHONE);
  });

  it('is the screen below the cap and the cap above it', () => {
    expect(contentBlockWidth(FLOOR)).toBe(FLOOR);
    expect(contentBlockWidth(REFERENCE_PHONE)).toBe(REFERENCE_PHONE);
    expect(contentBlockWidth(UNFOLDED_PORTRAIT)).toBe(CONTENT_BLOCK_MAX);
    expect(contentBlockWidth(UNFOLDED_LANDSCAPE)).toBe(CONTENT_BLOCK_MAX);
  });
});

describe('the reading measure', () => {
  // The whole of why there is no second column at medium: the measure at 707
  // is the same 372 it is at 412, so a cap that binds continuously leaves no
  // surplus to grid into.
  it('is the design system’s own column from the reference phone up', () => {
    expect(readingMeasure(REFERENCE_PHONE)).toBe(tokens.layout.readingColumnMax);
    expect(readingMeasure(UNFOLDED_PORTRAIT)).toBe(tokens.layout.readingColumnMax);
    expect(readingMeasure(UNFOLDED_LANDSCAPE)).toBe(tokens.layout.readingColumnMax);
  });

  // The one figure the 360dp floor costs, and the card states it in that shape:
  // "the reading column falls from 372 to 320".
  it('falls to 320 at the floor', () => {
    expect(readingMeasure(FLOOR)).toBe(320);
  });
});

/**
 * The figures `screens-at-every-width.html` publishes, derived rather than
 * restated.
 *
 * Every one of them is the block and a token the app already holds, so a card
 * whose measurement moved and a repository that did not follow cannot both stay
 * green. The two that are not here belong to the modules that own them: the
 * carousel card is in `garden/scale.test.ts` and the plot scene's two caps are
 * `plot-scene.tsx`'s own tokens.
 */
describe('the measurements the card publishes', () => {
  it('leaves the block whole beside the rail, at every width the rail is drawn at', () => {
    const beside = (width: number): number => width - tokens.layout.navRailWidth;
    // Section 4's own figures: the sheet frame is the content region beside the
    // rail, and the block caps inside that.
    expect(beside(UNFOLDED_PORTRAIT)).toBe(627);
    expect(beside(UNFOLDED_LANDSCAPE)).toBe(743);
    expect(beside(tokens.layout.bandMediumFrom)).toBe(520);
  });

  it('puts the canvas the card measures either side of the block', () => {
    const canvas = (region: number): number => (region - CONTENT_BLOCK_MAX) / 2;
    // Beside a rail, which is sections 3 and 12.
    expect(canvas(UNFOLDED_PORTRAIT - tokens.layout.navRailWidth)).toBe(107.5);
    expect(canvas(UNFOLDED_LANDSCAPE - tokens.layout.navRailWidth)).toBe(165.5);
    // On sign-in, which carries no navigation at any width. Section 1.
    expect(canvas(UNFOLDED_PORTRAIT)).toBe(147.5);
  });

  it('measures 380 inside a sheet rather than 372, which the reference phone already draws', () => {
    // Section 8. A sheet spends `space.md` each side rather than a gutter, so
    // the measure inside one is wider than the measure on a screen.
    const inSheet = CONTENT_BLOCK_MAX - tokens.space.md * 2;
    expect(inSheet).toBe(380);
    // The counted field's two controls, end to end across that measure.
    expect(inSheet - tokens.touch.control).toBe(324);
  });

  it('leaves the diary entry the block less its date lane and a gutter', () => {
    // Section 9. The lane is `layout.spineGutter` measured from the screen
    // edge, and `ui/diary-entry.tsx` builds the same distance from the other
    // side: a `space.xl` date margin and a `space.md` gap, after the gutter
    // every surface already takes. The two have to agree or the date stops
    // sitting beside the entry it dates.
    expect(tokens.layout.screenGutter + tokens.space.xl + tokens.space.md).toBe(
      tokens.layout.spineGutter,
    );
    const entry = (width: number): number =>
      contentBlockWidth(width) - tokens.layout.spineGutter - tokens.layout.screenGutter;
    expect(entry(UNFOLDED_PORTRAIT)).toBe(324);
    expect(entry(FLOOR)).toBe(272);
  });
});
