import { color, tokens } from '@trellis/design-tokens';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import {
  adaptiveBackground,
  adaptiveForeground,
  adaptiveMonochrome,
  splashMark,
  squareIcon,
} from './drawings.js';
import {
  BOX_UNITS,
  DARK_SCENE_OPACITY,
  MARK_COLOURS,
  SAFE_DIAMETER_UNITS,
  SAFE_RADIUS_UNITS,
} from '@trellis/app-mark';
import { rasterise } from './raster.js';

/**
 * What the drawings actually put on the glass, measured off the pixels rather
 * than off the arithmetic that produced them.
 *
 * `geometry.test.ts` proves the numbers agree with each other. This file exists
 * because they can agree and still be wrong about the picture: on 2026-08-12 the
 * leaf was scaled by its blade alone, the midrib's round cap sat a whole glyph
 * unit past that blade, and the foreground layer's ink reached 33.63 units of a
 * 33 unit safe radius. Nothing in the arithmetic could see it, and this could.
 */

/**
 * How wide a drawing is rasterised to be measured, in pixels.
 *
 * One pixel is then about a fifth of one unit of the 108 box, which resolves
 * the one-unit margin the mark keeps inside the safe circle five times over.
 */
const MEASURE_PIXELS = 512;

/** Where the middle of a pixel sits, relative to its top left corner. */
const HALF_PIXEL = 0.5;

/** How opaque a pixel has to be to count as ink, out of 255. */
const INK_ALPHA = 128;

/** How many bytes one pixel is, decoded: red, green, blue and alpha. */
const RGBA_STRIDE = 4;

/**
 * How far the furthest drawn pixel sits from the middle of a drawing.
 *
 * @param svg - The whole SVG document.
 * @param boxUnits - How many units of the mark's own box that document shows.
 * @returns The reach, in those units.
 */
async function inkReach(svg: string, boxUnits: number): Promise<number> {
  const png = await rasterise(svg, MEASURE_PIXELS, 'transparent');
  const { data } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const centre = MEASURE_PIXELS / 2;
  let furthest = 0;
  for (let pixel = 0; pixel < MEASURE_PIXELS * MEASURE_PIXELS; pixel += 1) {
    if ((data[pixel * RGBA_STRIDE + RGBA_STRIDE - 1] ?? 0) < INK_ALPHA) continue;
    const x = (pixel % MEASURE_PIXELS) + HALF_PIXEL;
    const y = Math.floor(pixel / MEASURE_PIXELS) + HALF_PIXEL;
    furthest = Math.max(furthest, Math.hypot(x - centre, y - centre));
  }
  return (furthest / MEASURE_PIXELS) * boxUnits;
}

describe('the layers a launcher may mask', () => {
  it('keeps the foreground inside the safe circle, midrib caps and all', async () => {
    expect(await inkReach(adaptiveForeground(), BOX_UNITS)).toBeLessThan(SAFE_RADIUS_UNITS);
  });

  it('keeps the themed layer inside it too', async () => {
    expect(await inkReach(adaptiveMonochrome(), BOX_UNITS)).toBeLessThan(SAFE_RADIUS_UNITS);
  });

  it('keeps the splash mark inside the circle Android reserves for it', async () => {
    expect(await inkReach(splashMark('light'), SAFE_DIAMETER_UNITS)).toBeLessThan(
      SAFE_RADIUS_UNITS,
    );
  });

  it('fills the background layer to the very edge, because that is the half that gets clipped', async () => {
    const corner = (BOX_UNITS / 2) * Math.SQRT2;
    expect(await inkReach(adaptiveBackground(), BOX_UNITS)).toBeCloseTo(corner, 0);
  });
});

/**
 * WCAG 2.2's own two definitions, which is what the design system's sunlight
 * floors are expressed in: relative luminance, and the contrast ratio between
 * two of them. Written here rather than imported because nothing in this
 * repository computes a contrast ratio yet, and the mark has to be held to the
 * floors the system publishes.
 */
const SRGB_LINEAR_LIMIT = 0.03928;
const SRGB_LOW_DIVISOR = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722] as const;
const CONTRAST_OFFSET = 0.05;

/** One `#RRGGBB` colour, as three channels between zero and one. */
function channels(hex: string): readonly number[] {
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
  const linear = channels(hex).map((channel) =>
    channel <= SRGB_LINEAR_LIMIT
      ? channel / SRGB_LOW_DIVISOR
      : ((channel + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA,
  );
  return linear.reduce(
    (total, channel, index) => total + channel * (LUMINANCE_WEIGHTS[index] ?? 0),
    0,
  );
}

/** WCAG contrast ratio, which is symmetrical in its two arguments. */
function contrast(one: string, other: string): number {
  const [lighter, darker] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return ((lighter ?? 0) + CONTRAST_OFFSET) / ((darker ?? 0) + CONTRAST_OFFSET);
}

/** One colour laid over another at an opacity, which is what the dark splash does. */
function over(front: string, back: string, opacity: number): string {
  const behind = channels(back);
  const mixed = channels(front).map((channel, index) =>
    Math.round((channel * opacity + (behind[index] ?? 0) * (1 - opacity)) * 255),
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

describe('the mark under the sunlight floors the design system publishes', () => {
  it('holds the leaf against its paper to the floor a status mark is held to', () => {
    expect(contrast(MARK_COLOURS.leaf, MARK_COLOURS.ground)).toBeGreaterThan(
      tokens.sunlight.floors.statusMark.wcag,
    );
  });

  it('holds the dimmed leaf against the dark canvas to the same floor', () => {
    const dimmed = over(MARK_COLOURS.leaf, MARK_COLOURS.groundDark, DARK_SCENE_OPACITY);
    expect(contrast(dimmed, MARK_COLOURS.groundDark)).toBeGreaterThan(
      tokens.sunlight.floors.statusMark.wcag,
    );
  });

  it('keeps the trellis a texture rather than a second mark', () => {
    const battens = contrast(MARK_COLOURS.batten, MARK_COLOURS.ground);
    expect(battens).toBeGreaterThan(tokens.sunlight.floors.decorative.wcag);
    expect(battens).toBeLessThan(contrast(MARK_COLOURS.leaf, MARK_COLOURS.ground));
  });

  it('draws the splash on the canvas colour of each palette', () => {
    expect(MARK_COLOURS.ground).toBe(color('bg.canvas', 'light'));
    expect(MARK_COLOURS.groundDark).toBe(color('bg.canvas', 'dark'));
  });
});

describe('the square icon', () => {
  it('shows the masked viewport rather than the whole layer, so iOS and Android agree', () => {
    expect(squareIcon()).toContain('viewBox="18 18 72 72"');
  });

  it('carries no rounding of its own, because both platforms apply theirs', () => {
    expect(squareIcon()).not.toContain(' rx=');
  });
});
