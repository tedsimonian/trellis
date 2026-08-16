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
