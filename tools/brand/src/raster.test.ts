import { describe, expect, it } from 'vitest';

import { LAYER_PIXELS } from './assets.js';
import { adaptiveForeground, squareIcon } from './drawings.js';
import { CENTRE_UNITS, round } from '@trellis/app-mark';
import { pixelDistance, rasterise, readPngHeader } from './raster.js';

/**
 * What the check reads off a raster, and how far it can tell two of them apart.
 *
 * `run.ts` tolerates a mean difference of one part in 255 so that two builds of
 * the same rasteriser on two operating systems do not fail continuous
 * integration over a compression choice. That tolerance is only defensible if a
 * real change scores far above it, which is what this file measures.
 */

/** A raster small enough to compare quickly and large enough to draw the leaf. */
const TEST_PIXELS = 256;

/** How far the leaf is moved to prove the comparison notices, in box units. */
const NUDGE_UNITS = 1;

/** The tolerance `run.ts` allows, restated here so this file measures against it. */
const RASTER_TOLERANCE = 1;

/**
 * How much clear water a real change has to leave above that tolerance.
 *
 * Twice, because that is what the smallest move worth catching actually
 * measures: a one-unit move scores 2.15 on this layer and 3.72 on the square
 * icon. Asserting more would be asserting a number this drawing does not
 * produce.
 */
const TOLERANCE_HEADROOM = 2;

/** The same drawing with the leaf moved one unit of the 108 box sideways. */
function nudgedForeground(): string {
  const centre = `translate(${String(round(CENTRE_UNITS))} ${String(round(CENTRE_UNITS))})`;
  const moved = `translate(${String(round(CENTRE_UNITS + NUDGE_UNITS))} ${String(round(CENTRE_UNITS))})`;
  const svg = adaptiveForeground().replace(centre, moved);
  if (svg.includes(centre))
    throw new Error('The leaf transform is no longer written as this test expects.');
  return svg;
}

describe('reading a raster back', () => {
  it('reads the size and the alpha channel of an opaque drawing', async () => {
    const png = await rasterise(squareIcon(), TEST_PIXELS, 'opaque');
    expect(readPngHeader(png)).toEqual({
      width: TEST_PIXELS,
      height: TEST_PIXELS,
      hasAlpha: false,
    });
  });

  it('reads the alpha channel of a layer that keeps one', async () => {
    const png = await rasterise(adaptiveForeground(), TEST_PIXELS, 'transparent');
    expect(readPngHeader(png)?.hasAlpha).toBe(true);
  });

  it('says a file is not a PNG rather than throwing whatever a decoder throws', () => {
    expect(readPngHeader(new Uint8Array([0x3c, 0x73, 0x76, 0x67]))).toBeNull();
  });

  it('rasterises at the size it was asked for, however large', async () => {
    const png = await rasterise(squareIcon(), LAYER_PIXELS, 'opaque');
    expect(readPngHeader(png)?.width).toBe(LAYER_PIXELS);
  });
});

describe('comparing two rasters', () => {
  it('scores one drawing against itself at zero', async () => {
    const [one, other] = await Promise.all([
      rasterise(adaptiveForeground(), TEST_PIXELS, 'transparent'),
      rasterise(adaptiveForeground(), TEST_PIXELS, 'transparent'),
    ]);
    expect(await pixelDistance(one, other)).toBe(0);
  });

  it('scores a one-unit move far above the tolerance the check allows', async () => {
    const [committed, moved] = await Promise.all([
      rasterise(adaptiveForeground(), TEST_PIXELS, 'transparent'),
      rasterise(nudgedForeground(), TEST_PIXELS, 'transparent'),
    ]);
    const distance = await pixelDistance(committed, moved);
    expect(distance).not.toBeNull();
    expect(distance ?? 0).toBeGreaterThan(RASTER_TOLERANCE * TOLERANCE_HEADROOM);
  });

  it('refuses to score two rasters of different sizes', async () => {
    const [small, large] = await Promise.all([
      rasterise(squareIcon(), TEST_PIXELS, 'opaque'),
      rasterise(squareIcon(), TEST_PIXELS * 2, 'opaque'),
    ]);
    expect(await pixelDistance(small, large)).toBeNull();
  });
});
