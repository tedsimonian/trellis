/**
 * A picture in memory, and the two ways one gets to and from a file.
 *
 * Every capture this harness takes is an 8 bit non-interlaced PNG at the phone's
 * own size, so this reads that shape and refuses anything else by name rather
 * than by drawing something wrong. The contact sheets it writes are the same
 * shape, so one representation covers both directions.
 */

import { readFile, writeFile } from 'node:fs/promises';

import { decode, encode } from 'fast-png';

/** How many bytes one pixel takes here. Red, green and blue, with no alpha. */
export const CHANNELS = 3;

/** A picture as bytes: three per pixel, row by row from the top left. */
export interface Raster {
  /** Width in pixels. */
  readonly width: number;
  /** Height in pixels. */
  readonly height: number;
  /** Red, green and blue for every pixel, in reading order. */
  readonly rgb: Uint8Array;
}

/** What a decoded PNG has to be before this harness will compare it. */
const SUPPORTED_DEPTH = 8;

/**
 * Says why a picture cannot be read, in the sentence the reader has to act on.
 *
 * @param path - The file that was read.
 * @param complaint - What is wrong with it.
 * @returns The failure to throw.
 */
function unreadable(path: string, complaint: string): Error {
  return new Error(
    `${path} is ${complaint}. The harness captures 8 bit colour or greyscale PNGs and compares those; a picture in another shape did not come from a capture.`,
  );
}

/**
 * Widens one decoded pixel into red, green and blue.
 *
 * A capture arrives as three channels, and a contact sheet read back in may
 * arrive as one where it was written flat. Alpha is dropped rather than
 * composited, because nothing this harness writes is transparent.
 *
 * @param source - The decoded samples.
 * @param at - The first sample of the pixel.
 * @param channels - How many samples each pixel has.
 * @returns Its red, green and blue.
 */
function pixelAt(source: Uint8Array, at: number, channels: number): readonly number[] {
  const first = source[at] ?? 0;
  if (channels >= CHANNELS) return [first, source[at + 1] ?? 0, source[at + 2] ?? 0];
  return [first, first, first];
}

/**
 * Reads a PNG off the disk as three bytes a pixel.
 *
 * @param path - The file to read.
 * @returns The picture.
 * @throws {Error} When the file is not a PNG this harness can compare.
 */
export async function readRaster(path: string): Promise<Raster> {
  const decoded = decode(await readFile(path));
  if (decoded.depth !== SUPPORTED_DEPTH) {
    throw unreadable(path, `${decoded.depth} bits a channel rather than ${SUPPORTED_DEPTH}`);
  }
  if (decoded.palette !== undefined) throw unreadable(path, 'paletted');

  const { width, height, channels } = decoded;
  const rgb = new Uint8Array(width * height * CHANNELS);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    rgb.set(pixelAt(decoded.data as Uint8Array, pixel * channels, channels), pixel * CHANNELS);
  }
  return { width, height, rgb };
}

/**
 * Writes a picture out as a PNG.
 *
 * @param path - The file to write.
 * @param raster - The picture.
 */
export async function writeRaster(path: string, raster: Raster): Promise<void> {
  const { width, height, rgb } = raster;
  await writeFile(path, encode({ width, height, data: rgb, channels: CHANNELS, depth: 8 }));
}

/**
 * Whether a picture is one flat colour and nothing else.
 *
 * A capture that carries a single colour drew nothing. The prototype's
 * read-back was photographed at a step its state machine no longer has for two
 * days, and every one of those pictures was 334,544 pixels of the canvas
 * colour; the comparison scored the app against them eight times and said
 * nothing, because a file that is present passes every check a file that is
 * absent fails. So this is the same failure as a missing picture and is read
 * the same way, in `compare.ts`.
 *
 * Deliberately the whole of the test. One colour is what a page that rendered
 * no screen produces, and anything finer would be this instrument judging the
 * quality of a capture rather than saying whether one happened.
 *
 * @param raster - The picture.
 * @returns Whether every pixel is the same colour.
 */
export function isOneColour(raster: Raster): boolean {
  const { rgb } = raster;
  for (let at = CHANNELS; at < rgb.length; at += 1) {
    if (rgb[at] !== rgb[at % CHANNELS]) return false;
  }
  return true;
}

/** A picture that can still be drawn into. */
export interface Canvas extends Raster {
  /** Red, green and blue for every pixel, in reading order. */
  readonly rgb: Uint8Array;
}

/**
 * A picture of one colour, to draw onto.
 *
 * @param width - Width in pixels.
 * @param height - Height in pixels.
 * @param colour - The red, green and blue to fill it with.
 * @returns The canvas.
 */
export function canvasOf(width: number, height: number, colour: readonly number[]): Canvas {
  const rgb = new Uint8Array(width * height * CHANNELS);
  for (let pixel = 0; pixel < width * height; pixel += 1) rgb.set(colour, pixel * CHANNELS);
  return { width, height, rgb };
}

/**
 * Copies one picture onto another.
 *
 * Anything that would land outside the canvas is dropped rather than wrapping
 * onto the next row, which is what an unchecked row copy does.
 *
 * @param canvas - What is drawn onto.
 * @param source - What is drawn.
 * @param left - Where its left edge goes.
 * @param top - Where its top edge goes.
 */
export function draw(canvas: Canvas, source: Raster, left: number, top: number): void {
  const width = Math.min(source.width, canvas.width - left);
  if (width <= 0) return;
  for (let row = 0; row < source.height; row += 1) {
    const y = top + row;
    if (y < 0 || y >= canvas.height) continue;
    const from = row * source.width * CHANNELS;
    canvas.rgb.set(
      source.rgb.subarray(from, from + width * CHANNELS),
      (y * canvas.width + left) * CHANNELS,
    );
  }
}

/**
 * Fills a rectangle of a canvas with one colour.
 *
 * @param canvas - What is drawn onto.
 * @param box - Where, in pixels from the top left.
 * @param colour - The red, green and blue to fill it with.
 */
export function fill(
  canvas: Canvas,
  box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  colour: readonly number[],
): void {
  const right = Math.min(box.x + box.width, canvas.width);
  const bottom = Math.min(box.y + box.height, canvas.height);
  for (let y = Math.max(0, box.y); y < bottom; y += 1) {
    for (let x = Math.max(0, box.x); x < right; x += 1) {
      canvas.rgb.set(colour, (y * canvas.width + x) * CHANNELS);
    }
  }
}
