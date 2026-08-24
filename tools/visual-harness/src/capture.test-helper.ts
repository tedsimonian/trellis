/**
 * Writing one capture, which is a picture and the reading of it together.
 *
 * **A capture is one act, so a test writes one too.** The comparison refuses a
 * reading that was not read off the picture beside it, and a test that wrote the
 * two separately would have to name the digest itself, which is the one thing
 * nothing outside `words.ts` should ever do. So every test writes a capture
 * through this, exactly as `app-web.ts` writes one through `shutter`, and a test
 * that wants a reading and a picture that were frozen apart says so by calling
 * this twice with two different pictures.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { captureFileName, wordsFileName, type Theme } from './device.js';
import { writeRaster, type Raster } from './raster.js';
import { writeReading } from './words.js';

/** One capture on the disk: a picture, and the words read off it. */
export interface WrittenCapture {
  /** Where the picture went. */
  readonly picture: string;
  /** Where the reading went. */
  readonly words: string;
}

/**
 * Writes one capture into a directory, the picture and its reading together.
 *
 * @param directory - Which side of a pair to write into.
 * @param surface - The surface's name.
 * @param theme - The palette.
 * @param picture - What the screen looked like.
 * @param words - What it said.
 * @returns Where the two files went.
 */
export async function writeCapture(
  directory: string,
  surface: string,
  theme: Theme,
  picture: Raster,
  words: string,
): Promise<WrittenCapture> {
  const drawn = join(directory, captureFileName(surface, theme, 'app'));
  const said = join(directory, wordsFileName(surface, theme, 'app'));
  await writeRaster(drawn, picture);
  // Read back rather than encoded a second time, which is the production path's
  // own rule: the head names the bytes that are on the disk.
  await writeReading(said, words, await readFile(drawn));
  return { picture: drawn, words: said };
}
