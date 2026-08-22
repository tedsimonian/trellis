import sharp from 'sharp';

import type { Opacity } from './assets.js';

/**
 * Turning a drawing into the raster a platform will accept, and reading a
 * raster back well enough to refuse a wrong one.
 *
 * Rasterising is done by sharp, which is the same library Expo's own
 * `@expo/image-utils` uses to resample these files during a build, so nothing
 * here introduces a second image pipeline.
 */

/**
 * The resolution the SVG is parsed at before it is scaled.
 *
 * The drawings are authored on a 108 unit box, and sharp's SVG loader
 * rasterises at a density in dots per inch against a 96 dpi nominal size. A
 * density well above the target keeps the diagonal battens from being resolved
 * at the box's own scale and then enlarged, which is what produces stepped
 * edges on a 45 degree line.
 */
const RASTER_DENSITY_DPI = 2400;

/**
 * Rasterises one drawing.
 *
 * An opaque asset has its alpha channel removed rather than merely covered.
 * Apple refuses an app icon with any transparent pixel, and a file whose ground
 * happens to be opaque still carries a channel that says it might not be.
 *
 * @param svg - The whole SVG document.
 * @param pixels - How wide and tall the result is.
 * @param opacity - Whether the result keeps an alpha channel.
 * @returns The PNG bytes.
 */
export async function rasterise(
  svg: string,
  pixels: number,
  opacity: Opacity,
): Promise<Uint8Array> {
  const drawn = sharp(Buffer.from(svg), { density: RASTER_DENSITY_DPI }).resize(pixels, pixels);
  const flattened = opacity === 'opaque' ? drawn.removeAlpha() : drawn;
  return await flattened.png().toBuffer();
}

/** What a PNG's header says about it. */
export interface PngHeader {
  readonly width: number;
  readonly height: number;
  readonly hasAlpha: boolean;
}

/** The eight bytes every PNG begins with. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Where the IHDR chunk's width, height and colour type sit, from the start of the file. */
const IHDR_WIDTH_OFFSET = 16;
const IHDR_HEIGHT_OFFSET = 20;
const IHDR_COLOUR_TYPE_OFFSET = 25;

/** The shortest run of bytes that can carry a signature and a complete IHDR. */
const SMALLEST_PNG_BYTES = IHDR_COLOUR_TYPE_OFFSET + 1;

/**
 * The PNG colour types that carry an alpha channel: greyscale with alpha, and
 * truecolour with alpha. The other three do not.
 */
const ALPHA_COLOUR_TYPES = new Set([4, 6]);

/**
 * Reads a PNG's header.
 *
 * Done by hand rather than through sharp because it is thirteen bytes of a
 * fixed-position chunk, and because the check that uses it has to be able to
 * say "this is not a PNG" rather than throw whatever a decoder throws.
 *
 * @param bytes - The file as read from disk.
 * @returns What the header says, or null if this is not a PNG.
 */
export function readPngHeader(bytes: Uint8Array): PngHeader | null {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (buffer.length < SMALLEST_PNG_BYTES) return null;
  if (!buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return null;
  return {
    width: buffer.readUInt32BE(IHDR_WIDTH_OFFSET),
    height: buffer.readUInt32BE(IHDR_HEIGHT_OFFSET),
    hasAlpha: ALPHA_COLOUR_TYPES.has(buffer.readUInt8(IHDR_COLOUR_TYPE_OFFSET)),
  };
}

/**
 * How far apart two rasters are, as a mean absolute difference over every
 * channel of every pixel, out of 255.
 *
 * Both are decoded to raw pixels with an alpha channel forced on, so a file
 * written without one still compares against a drawing that has one. Comparing
 * pixels rather than file bytes is what lets the check tolerate two builds of
 * the same rasteriser making different compression choices about the same
 * picture.
 *
 * @param left - One raster, as read from disk.
 * @param right - The other, freshly drawn.
 * @returns The mean difference, or null when the two do not decode to the same shape.
 */
export async function pixelDistance(left: Uint8Array, right: Uint8Array): Promise<number | null> {
  const [a, b] = await Promise.all([left, right].map(decodeRaw));
  if (a === undefined || a.length !== b?.length) return null;
  let total = 0;
  for (let index = 0; index < a.length; index += 1) {
    total += Math.abs((a[index] ?? 0) - (b[index] ?? 0));
  }
  return total / a.length;
}

/** One raster, as raw RGBA bytes. */
async function decodeRaw(image: Uint8Array): Promise<Buffer> {
  return await sharp(image).ensureAlpha().raw().toBuffer();
}
