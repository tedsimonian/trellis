/**
 * Structural similarity, as Wang, Bovik, Sheikh and Simoncelli published it in
 * "Image Quality Assessment: From Error Visibility to Structural Similarity",
 * IEEE Transactions on Image Processing 13(4), April 2004.
 *
 * Every figure below is theirs. The one departure is stated where it is made:
 * the reference implementation downsamples a large picture before scoring it,
 * and this one does not, because these two pictures are already at the phone's
 * own scale and the drift this instrument exists to catch is measured in single
 * density-independent pixels.
 */

import { at } from './plane.js';

/** The window radius. Wang et al. use an 11 by 11 window, so five each side. */
const WINDOW_RADIUS = 5;

/** The window's standard deviation in pixels. Wang et al., section III-B. */
const WINDOW_SIGMA = 1.5;

/**
 * The dynamic range of the plane being scored.
 *
 * One, because the plane is Oklab lightness, which runs from 0 at black to 1 at
 * white. The reference implementation uses 255 for an 8 bit greyscale picture,
 * which is the same statement in that plane's own units.
 */
const DYNAMIC_RANGE = 1;

/** Wang et al.'s `K1`, which stabilises the luminance term near zero. */
const K1 = 0.01;

/** Wang et al.'s `K2`, which stabilises the contrast and structure terms. */
const K2 = 0.03;

/** The luminance stabiliser, `(K1 L)^2`. */
const C1 = (K1 * DYNAMIC_RANGE) ** 2;

/** The contrast and structure stabiliser, `(K2 L)^2`. */
const C2 = (K2 * DYNAMIC_RANGE) ** 2;

/**
 * The window, as one dimension of it.
 *
 * The 11 by 11 window is circularly symmetric, so it is the outer product of
 * this with itself and convolving twice with this is exactly convolving once
 * with that. It costs 22 multiplies a pixel instead of 121.
 */
const WINDOW = buildWindow();

/**
 * Builds the window above.
 *
 * @returns The taps, summing to one.
 */
function buildWindow(): Float64Array {
  const taps = new Float64Array(WINDOW_RADIUS * 2 + 1);
  let total = 0;
  for (let tap = 0; tap < taps.length; tap += 1) {
    const distance = tap - WINDOW_RADIUS;
    const weight = Math.exp(-(distance * distance) / (2 * WINDOW_SIGMA * WINDOW_SIGMA));
    taps[tap] = weight;
    total += weight;
  }
  for (let tap = 0; tap < taps.length; tap += 1) taps[tap] = (taps[tap] ?? 0) / total;
  return taps;
}

/**
 * Reflects an index back inside a row or a column.
 *
 * The window is applied over every pixel rather than only over those a whole
 * window fits around, because the tab bar sits on the bottom edge of every
 * signed-in surface and a window that had to fit whole would drop the last five
 * rows of it unscored. Reflecting is the usual answer and the one that adds no
 * edge of its own.
 *
 * @param at - The index asked for, which may be outside.
 * @param length - How many there are.
 * @returns An index that is inside.
 */
function reflected(at: number, length: number): number {
  if (at < 0) return -at - 1;
  if (at >= length) return length * 2 - at - 1;
  return at;
}

/**
 * Which way a separable pass runs, as the four numbers a loop needs.
 *
 * The two directions are the same arithmetic with the strides exchanged, so the
 * choice is made once here rather than four times inside the loop.
 */
interface Axis {
  /** How many values one line holds, which is how far a tap may walk. */
  readonly length: number;
  /** How far apart two values of one line are. */
  readonly stride: number;
  /** How many lines there are. */
  readonly lines: number;
  /** How far apart two lines are. */
  readonly lineStride: number;
}

/**
 * The axis a pass runs along.
 *
 * @param width - How wide the plane is.
 * @param height - How tall it is.
 * @param horizontal - Whether to run along rows rather than down columns.
 * @returns The four numbers that direction is.
 */
function axisOf(width: number, height: number, horizontal: boolean): Axis {
  return horizontal
    ? { length: width, stride: 1, lines: height, lineStride: width }
    : { length: height, stride: width, lines: width, lineStride: 1 };
}

/**
 * Convolves one plane with the window, along one axis.
 *
 * @param plane - The values.
 * @param axis - Which way to run.
 * @returns A new plane of the same size.
 */
function pass(plane: Float64Array, axis: Axis): Float64Array {
  const out = new Float64Array(plane.length);
  for (let line = 0; line < axis.lines; line += 1) {
    const start = line * axis.lineStride;
    for (let index = 0; index < axis.length; index += 1) {
      let total = 0;
      for (let tap = 0; tap < WINDOW.length; tap += 1) {
        const from = reflected(index + tap - WINDOW_RADIUS, axis.length);
        total += at(WINDOW, tap) * at(plane, start + from * axis.stride);
      }
      out[start + index * axis.stride] = total;
    }
  }
  return out;
}

/**
 * Applies the window to a whole plane.
 *
 * @param plane - The values.
 * @param width - How wide the plane is.
 * @param height - How tall it is.
 * @returns The windowed mean at every pixel.
 */
export function windowed(plane: Float64Array, width: number, height: number): Float64Array {
  return pass(pass(plane, axisOf(width, height, true)), axisOf(width, height, false));
}

/**
 * Multiplies two planes pixel by pixel.
 *
 * @param first - One plane.
 * @param second - The other, of the same size.
 * @returns Their product.
 */
function times(first: Float64Array, second: Float64Array): Float64Array {
  const out = new Float64Array(first.length);
  for (let at = 0; at < out.length; at += 1) out[at] = (first[at] ?? 0) * (second[at] ?? 0);
  return out;
}

/**
 * Scores two planes against each other, pixel by pixel.
 *
 * @param first - One plane, in the range the dynamic range above states.
 * @param second - The other, of the same size.
 * @param width - How wide both are.
 * @param height - How tall both are.
 * @returns The structural similarity at every pixel, 1 where the two agree.
 * @throws {Error} When the two planes are not the same size.
 */
export function ssimMap(
  first: Float64Array,
  second: Float64Array,
  width: number,
  height: number,
): Float64Array {
  if (first.length !== second.length) {
    throw new Error('Two pictures of different sizes cannot be compared without scaling one.');
  }
  const meanFirst = windowed(first, width, height);
  const meanSecond = windowed(second, width, height);
  const squareFirst = windowed(times(first, first), width, height);
  const squareSecond = windowed(times(second, second), width, height);
  const product = windowed(times(first, second), width, height);

  const out = new Float64Array(first.length);
  for (let at = 0; at < out.length; at += 1) {
    const one = meanFirst[at] ?? 0;
    const other = meanSecond[at] ?? 0;
    const varianceOne = (squareFirst[at] ?? 0) - one * one;
    const varianceOther = (squareSecond[at] ?? 0) - other * other;
    const covariance = (product[at] ?? 0) - one * other;
    out[at] =
      ((2 * one * other + C1) * (2 * covariance + C2)) /
      ((one * one + other * other + C1) * (varianceOne + varianceOther + C2));
  }
  return out;
}
