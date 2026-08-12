import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import {
  BOX_UNITS,
  bladeRadius,
  CENTRE_UNITS,
  inkRadius,
  leafScale,
  placedBladePoints,
  RESERVED_MARGIN_UNITS,
  SAFE_DIAMETER_UNITS,
  SAFE_MARGIN_UNITS,
  SAFE_RADIUS_UNITS,
  TRELLIS_PITCH_UNITS,
  UNIT_IN_DP,
  VIEWPORT_UNITS,
} from './geometry.js';

/**
 * The arithmetic behind the mark, checked against Android's own figures and
 * against the design system's.
 *
 * Nothing here rasterises anything; `drawings.test.ts` does that. This file
 * covers the numbers a reader would otherwise have to take on trust.
 */

/** How close two derived lengths have to be to count as equal, in box units. */
const TOLERANCE_UNITS = 0.001;

describe("Android's own boxes", () => {
  it('leaves the masked viewport Android reserves a margin around', () => {
    expect(VIEWPORT_UNITS).toBe(BOX_UNITS - RESERVED_MARGIN_UNITS * 2);
  });

  it('keeps the safe circle inside that viewport', () => {
    expect(SAFE_DIAMETER_UNITS).toBeLessThanOrEqual(VIEWPORT_UNITS);
  });
});

describe('the trellis', () => {
  it('runs at the spacing step the design system publishes, at launcher size', () => {
    expect(TRELLIS_PITCH_UNITS * UNIT_IN_DP).toBe(tokens.space.md);
  });
});

describe('the leaf', () => {
  it('is scaled by its ink rather than by its outline, because the midrib caps reach further', () => {
    expect(inkRadius()).toBeGreaterThan(bladeRadius());
  });

  it('fills the safe circle less the margin, and no more', () => {
    expect(inkRadius() * leafScale()).toBeCloseTo(SAFE_RADIUS_UNITS - SAFE_MARGIN_UNITS, 6);
  });

  it('puts every point of its blade inside the safe circle', () => {
    const furthest = Math.max(
      ...placedBladePoints().map((point) =>
        Math.hypot(point.x - CENTRE_UNITS, point.y - CENTRE_UNITS),
      ),
    );
    expect(furthest).toBeLessThan(SAFE_RADIUS_UNITS - SAFE_MARGIN_UNITS + TOLERANCE_UNITS);
  });
});
