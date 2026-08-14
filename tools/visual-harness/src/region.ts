/**
 * A part of the screen, and the arithmetic for saying where a difference is.
 *
 * Everything here counts in device pixels from the top left corner of the
 * capture, which is the same unit `device.ts` states the phone's own size in, so
 * a region written into the divergence register can be read off a picture with a
 * ruler and typed in as it stands.
 */

import { tokens } from '@trellis/design-tokens';

import { DEVICE_WIDTH } from './device.js';

/** A rectangle of the screen, in device pixels from the top left. */
export interface Region {
  /** Pixels from the left edge. */
  readonly x: number;
  /** Pixels from the top edge. */
  readonly y: number;
  /** How wide, in pixels. */
  readonly width: number;
  /** How tall, in pixels. */
  readonly height: number;
}

/**
 * The smallest box worth naming, in pixels.
 *
 * The design system's smallest spacing step, which is the smallest distance it
 * can move anything by, so a box smaller than this cannot hold a difference the
 * system could have drawn on purpose. Every box this file reports is a whole
 * number of these.
 */
export const CELL = tokens.space['2xs'];

/**
 * How much of an axis a box has to cover before it is called the whole of it.
 *
 * A difference that runs the width of the screen but stops one pixel short of
 * each edge is a full-width difference to a reader, and saying so reads better
 * than four numbers. Set at nine tenths, which is wide enough that a card inset
 * by the screen gutter on both sides is still reported by its own columns:
 * two gutters are a tenth of the width at the phone size this harness captures.
 */
const SPANS_THE_AXIS = 0.9;

/**
 * The number of whole cells an axis of this length holds, rounded up.
 *
 * @param length - The length in pixels.
 * @returns How many cells cover it.
 */
export function cellsAcross(length: number): number {
  return Math.ceil(length / CELL);
}

/**
 * A band of the picture running the whole way across it.
 *
 * Almost every difference a screen has on purpose is a band rather than a box:
 * a screen is a column of rows, so what a different day or a different garden
 * changes runs from one edge to the other and stops at a seam a reader can
 * point at. Naming the two seams is what lets the chrome above and below the
 * band go on being judged.
 *
 * @param top - The first row inside the band.
 * @param bottom - The first row below it.
 * @param width - How wide the picture is.
 * @returns The band.
 */
export function band(top: number, bottom: number, width: number = DEVICE_WIDTH): Region {
  return { x: 0, y: top, width, height: bottom - top };
}

/**
 * Whether a point is inside a region.
 *
 * @param region - The region.
 * @param x - Pixels from the left edge.
 * @param y - Pixels from the top edge.
 * @returns Whether the point is in it.
 */
export function contains(region: Region, x: number, y: number): boolean {
  return (
    x >= region.x && x < region.x + region.width && y >= region.y && y < region.y + region.height
  );
}

/**
 * The area of a region in pixels.
 *
 * @param region - The region.
 * @returns Its area.
 */
export function area(region: Region): number {
  return region.width * region.height;
}

/**
 * The smallest region holding every cell named.
 *
 * @param cells - The cells, as column and row indices.
 * @returns The box in pixels, or null when no cell was named.
 */
export function boundingBox(
  cells: readonly { readonly column: number; readonly row: number }[],
): Region | null {
  const first = cells[0];
  if (first === undefined) return null;
  let left = first.column;
  let right = first.column;
  let top = first.row;
  let bottom = first.row;
  for (const cell of cells) {
    left = Math.min(left, cell.column);
    right = Math.max(right, cell.column);
    top = Math.min(top, cell.row);
    bottom = Math.max(bottom, cell.row);
  }
  return {
    x: left * CELL,
    y: top * CELL,
    width: (right - left + 1) * CELL,
    height: (bottom - top + 1) * CELL,
  };
}

/**
 * How a box's columns are named.
 *
 * @param region - The box.
 * @param width - The picture's width.
 * @returns The clause.
 */
function columnsOf(region: Region, width: number): string {
  if (region.width >= width * SPANS_THE_AXIS) return 'the full width';
  return `columns ${region.x} to ${region.x + region.width}`;
}

/**
 * Which third of the screen a box sits in, where it sits in one.
 *
 * @param region - The box.
 * @param height - The picture's height.
 * @returns A word for it, or an empty string when it spans more than one third.
 */
function bandOf(region: Region, height: number): string {
  const third = height / 3;
  if (region.y + region.height <= third) return ' at the top';
  if (region.y >= height - third) return ' at the foot';
  if (region.y >= third && region.y + region.height <= height - third) return ' in the middle';
  return '';
}

/**
 * Where a difference is, in a sentence.
 *
 * @param region - The box holding it, or null when there is none.
 * @param width - The picture's width.
 * @param height - The picture's height.
 * @returns The sentence, without a full stop.
 */
export function describeRegion(region: Region | null, width: number, height: number): string {
  if (region === null) return 'nowhere';
  const rows = `rows ${region.y} to ${region.y + region.height}`;
  return `${rows} across ${columnsOf(region, width)}${bandOf(region, height)}`;
}
