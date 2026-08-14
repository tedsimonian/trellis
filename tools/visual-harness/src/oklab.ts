/**
 * The colour space the comparison is made in.
 *
 * A difference measured on raw red, green and blue answers a question nobody
 * asked: the same numeric step is a glaring change in one part of the cube and
 * invisible in another, so a score built on it cannot be read as "how different
 * does this look". Oklab is a perceptual space, meaning a step of the same size
 * is about the same amount of difference wherever it is taken, which is the
 * property the threshold in `measure.ts` depends on.
 *
 * The transform is Bjorn Ottosson's, published at
 * https://bottosson.github.io/posts/oklab/ in December 2020, and every figure
 * below is quoted from it rather than fitted here. It is used in preference to
 * CIELAB because it is better behaved in the blues, which is where the design
 * system's own cold statusline sits.
 */

import { CHANNELS, type Raster } from './raster.js';

/** How many sRGB byte values there are, which is the size of the lookup table. */
const BYTE_VALUES = 256;

/** The largest byte value, which is what a channel is divided by to reach 0 to 1. */
const BYTE_MAX = 255;

/** Below this the sRGB transfer function is the straight segment. IEC 61966-2-1. */
const SRGB_LINEAR_LIMIT = 0.04045;

/** The slope of that straight segment. IEC 61966-2-1. */
const SRGB_LINEAR_SLOPE = 12.92;

/** The offset of the curved segment. IEC 61966-2-1. */
const SRGB_CURVE_OFFSET = 0.055;

/** The exponent of the curved segment. IEC 61966-2-1. */
const SRGB_CURVE_EXPONENT = 2.4;

/**
 * sRGB byte to linear light, worked out once for all 256 values.
 *
 * A pair of pictures is 626,240 pixels and each one would otherwise take three
 * `Math.pow` calls, which is the whole cost of the conversion.
 */
const LINEAR_FROM_BYTE = buildLinearTable();

/**
 * Fills the lookup table above.
 *
 * @returns Linear light for every sRGB byte value.
 */
function buildLinearTable(): Float64Array {
  const table = new Float64Array(BYTE_VALUES);
  for (let byte = 0; byte < BYTE_VALUES; byte += 1) {
    const value = byte / BYTE_MAX;
    table[byte] =
      value <= SRGB_LINEAR_LIMIT
        ? value / SRGB_LINEAR_SLOPE
        : ((value + SRGB_CURVE_OFFSET) / (1 + SRGB_CURVE_OFFSET)) ** SRGB_CURVE_EXPONENT;
  }
  return table;
}

/**
 * Linear sRGB to the cone responses Oklab is built on. Ottosson's `M1`.
 *
 * Three rows of three, in the order red, green, blue.
 */
const CONE_FROM_LINEAR = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
] as const;

/**
 * The cube-rooted cone responses to lightness and the two colour axes.
 * Ottosson's `M2`, in the order L, a, b.
 */
const OKLAB_FROM_CONE = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
] as const;

/** One picture split into the three planes the measure reads separately. */
export interface OklabPlanes {
  /** Perceptual lightness, 0 for black and 1 for white. */
  readonly lightness: Float64Array;
  /** The green to red axis. */
  readonly green: Float64Array;
  /** The blue to yellow axis. */
  readonly blue: Float64Array;
}

/** One colour, as Oklab states it: lightness, then the two colour axes. */
export type Oklab = readonly [lightness: number, green: number, blue: number];

/**
 * Applies one row of a three by three matrix.
 *
 * @param row - The row.
 * @param first - The first input.
 * @param second - The second input.
 * @param third - The third input.
 * @returns The row's output.
 */
function apply(row: readonly number[], first: number, second: number, third: number): number {
  return (row[0] ?? 0) * first + (row[1] ?? 0) * second + (row[2] ?? 0) * third;
}

/**
 * Converts one sRGB colour into Oklab.
 *
 * @param red - The red channel, 0 to 255.
 * @param green - The green channel, 0 to 255.
 * @param blue - The blue channel, 0 to 255.
 * @returns Its lightness and two colour axes.
 */
export function oklabOfBytes(red: number, green: number, blue: number): Oklab {
  const linearRed = LINEAR_FROM_BYTE[red] ?? 0;
  const linearGreen = LINEAR_FROM_BYTE[green] ?? 0;
  const linearBlue = LINEAR_FROM_BYTE[blue] ?? 0;

  const long = Math.cbrt(apply(CONE_FROM_LINEAR[0], linearRed, linearGreen, linearBlue));
  const medium = Math.cbrt(apply(CONE_FROM_LINEAR[1], linearRed, linearGreen, linearBlue));
  const short = Math.cbrt(apply(CONE_FROM_LINEAR[2], linearRed, linearGreen, linearBlue));

  return [
    apply(OKLAB_FROM_CONE[0], long, medium, short),
    apply(OKLAB_FROM_CONE[1], long, medium, short),
    apply(OKLAB_FROM_CONE[2], long, medium, short),
  ];
}

/** How many characters of a `#rrggbb` string one channel takes. */
const HEX_CHANNEL_CHARS = 2;

/** Where the channels start in a `#rrggbb` string. */
const HEX_FIRST_CHANNEL = 1;

/** The base a hex colour is written in. */
const HEX_BASE = 16;

/**
 * Converts a `#rrggbb` colour, as the design tokens write one, into Oklab.
 *
 * @param hex - The colour.
 * @returns Its lightness and two colour axes.
 * @throws {Error} When the string is not a six digit hex colour.
 */
export function oklabOfHex(hex: string): Oklab {
  if (!/^#[0-9a-f]{6}$/iu.test(hex)) throw new Error(`${hex} is not a #rrggbb colour.`);
  const channel = (index: number): number =>
    Number.parseInt(
      hex.slice(
        HEX_FIRST_CHANNEL + index * HEX_CHANNEL_CHARS,
        HEX_FIRST_CHANNEL + (index + 1) * HEX_CHANNEL_CHARS,
      ),
      HEX_BASE,
    );
  return oklabOfBytes(channel(0), channel(1), channel(2));
}

/**
 * Converts a whole picture into the three Oklab planes.
 *
 * @param raster - The picture.
 * @returns Its lightness and two colour axes, one value a pixel.
 */
export function oklabPlanes(raster: Raster): OklabPlanes {
  const pixels = raster.width * raster.height;
  const lightness = new Float64Array(pixels);
  const green = new Float64Array(pixels);
  const blue = new Float64Array(pixels);

  for (let pixel = 0; pixel < pixels; pixel += 1) {
    const at = pixel * CHANNELS;
    const [light, toGreen, toBlue] = oklabOfBytes(
      raster.rgb[at] ?? 0,
      raster.rgb[at + 1] ?? 0,
      raster.rgb[at + 2] ?? 0,
    );
    lightness[pixel] = light;
    green[pixel] = toGreen;
    blue[pixel] = toBlue;
  }
  return { lightness, green, blue };
}
