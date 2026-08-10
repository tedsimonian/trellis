import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import { LEAF_TONE_VALUES } from './generated/enums.js';

/**
 * `leaf_tone` is the one enumeration whose values are owned somewhere else.
 *
 * Every other vocabulary in `data/enums` is a domain fact this repository
 * decides. This one names steps of the design system's leaf ramp, so the
 * catalogue is a second copy of something `@trellis/design-tokens` already
 * publishes, and two copies drift. This test is what stops them: add a fifth
 * leaf to the palette, or rename one, and the catalogue has to follow before the
 * suite goes green again.
 */

/** How a leaf token is named in the earth palette, which is the ramp's own naming. */
const LEAF_TOKEN = /^leaf\d+$/;

describe('the leaf tone catalogue', () => {
  it('names every leaf the earth palette carries, and nothing else', () => {
    const inThePalette = Object.keys(tokens.color.earth)
      .filter((name) => LEAF_TOKEN.test(name))
      .sort();

    expect([...LEAF_TONE_VALUES].sort()).toStrictEqual(inThePalette);
  });

  it('is declared from the lightest tone to the darkest, which the drawing reads as an order', () => {
    const ramp = tokens.color.earth;
    const lightness = LEAF_TONE_VALUES.map((tone) => relativeLuminance(ramp[tone]));

    for (let step = 1; step < lightness.length; step += 1) {
      expect(lightness[step]).toBeLessThan(lightness[step - 1] ?? 0);
    }
  });
});

/** How many hex digits one channel of a colour takes. */
const DIGITS_PER_CHANNEL = 2;

/** The largest value one channel can hold, which is what turns a byte into a share. */
const CHANNEL_MAX = 255;

/**
 * The sRGB transfer function's own constants, from the specification.
 *
 * Reproduced rather than approximated because the test's whole claim is that the
 * ramp really does darken, and a rounded gamma could invert two neighbouring
 * steps that sit close together.
 */
const SRGB = { knee: 0.04045, slope: 12.92, offset: 0.055, scale: 1.055, gamma: 2.4 } as const;

/** How much each channel contributes to perceived lightness, from the sRGB specification. */
const CHANNEL_WEIGHT = { red: 0.2126, green: 0.7152, blue: 0.0722 } as const;

/**
 * One channel of a hex colour, as a linear share of full intensity.
 *
 * @param hex - The whole colour, including its leading hash.
 * @param index - Which channel: 0 for red, 1 for green, 2 for blue.
 * @returns The channel, linearised.
 */
function channel(hex: string, index: number): number {
  const start = 1 + index * DIGITS_PER_CHANNEL;
  const value = Number.parseInt(hex.slice(start, start + DIGITS_PER_CHANNEL), 16) / CHANNEL_MAX;
  return value <= SRGB.knee
    ? value / SRGB.slope
    : ((value + SRGB.offset) / SRGB.scale) ** SRGB.gamma;
}

/**
 * How light a colour is, on the scale the sRGB specification defines.
 *
 * @param hex - The colour, as the palette writes it.
 * @returns Zero for black, one for white.
 */
function relativeLuminance(hex: string): number {
  return (
    CHANNEL_WEIGHT.red * channel(hex, 0) +
    CHANNEL_WEIGHT.green * channel(hex, 1) +
    CHANNEL_WEIGHT.blue * channel(hex, 2)
  );
}
