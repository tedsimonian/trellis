import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { compare, runCouldNotDoItsJob, type CompareRequest } from './compare.js';
import { DEVICE_HEIGHT, DEVICE_WIDTH } from './device.js';
import { canvasOf, fill, isOneColour, writeRaster, type Raster } from './raster.js';

/**
 * A capture that drew nothing has to fail the run, and this is the proof.
 *
 * `onboarding-3-photo` drove a prototype state the state machine had dropped, so
 * every picture it wrote was 334,544 pixels of the canvas colour in both
 * palettes. The comparison scored the app against those pictures eight times
 * over two days and said nothing, because every check the harness had asked
 * whether a file was on the disk rather than whether anything was in it.
 *
 * So the check is the cheapest true statement about a capture: a picture of one
 * colour drew no screen. It is proved here by handing the comparison exactly
 * that picture, rather than by asserting the predicate alone, because the
 * failure that hid was the whole path from a file to a verdict.
 */

/** The canvas colour the light palette draws, which the blank pictures were. */
const LIGHT_CANVAS = [0xf7, 0xf0, 0xe5];

/** The ink the drawn picture puts on that canvas, so that it is not one colour. */
const LIGHT_INK = [0x19, 0x17, 0x15];

/** A box of ink big enough to stand for a screen having been drawn at all. */
const DRAWN_MARK = { x: 20, y: 40, width: 120, height: 24 };

/** The pair the blank picture broke, which is the pair this drives. */
const PAIR = { app: 'onboarding-read-back', proto: 'onboarding-3-read-back' };

/**
 * A picture of one flat colour, which is what a page that rendered no screen
 * photographs as.
 *
 * @returns The picture.
 */
function blankPicture(): Raster {
  return canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, LIGHT_CANVAS);
}

/**
 * The same picture with something drawn on it.
 *
 * @returns The picture.
 */
function drawnPicture(): Raster {
  const canvas = canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, LIGHT_CANVAS);
  fill(canvas, DRAWN_MARK, LIGHT_INK);
  return canvas;
}

describe('a picture of one colour', () => {
  it('is recognised, whichever colour it is', () => {
    expect(isOneColour(blankPicture())).toBe(true);
    expect(isOneColour(canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, LIGHT_INK))).toBe(true);
  });

  it('is not recognised once anything is drawn on it', () => {
    expect(isOneColour(drawnPicture())).toBe(false);
  });
});

describe('a comparison handed a blank capture', () => {
  let directory = '';
  let request: CompareRequest;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'trellis-blank-capture-'));
    request = {
      directory,
      baseline: directory,
      surfaces: [PAIR.app],
      themes: ['light'],
      widths: [DEVICE_WIDTH],
      register: [],
    };
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  /**
   * Writes one pair's two pictures into the run's directory.
   *
   * @param proto - The prototype's picture.
   * @param app - The app's picture.
   */
  async function writePair(proto: Raster, app: Raster): Promise<void> {
    await writeRaster(join(directory, `${PAIR.proto}.light.proto.png`), proto);
    await writeRaster(join(directory, `${PAIR.app}.light.app.png`), app);
  }

  it('refuses to judge the pair and fails the run', async () => {
    await writePair(blankPicture(), drawnPicture());
    const comparison = await compare(request);
    const pair = comparison.pairs[0];
    expect(pair?.outcome).toBe('blank');
    expect(pair?.measurement).toBeNull();
    expect(pair?.blank).toEqual([join(directory, `${PAIR.proto}.light.proto.png`)]);
    expect(runCouldNotDoItsJob(comparison)).toBe(true);
  });

  it('says the same about the app side, because a blank picture is blank either way', async () => {
    await writePair(drawnPicture(), blankPicture());
    const comparison = await compare(request);
    expect(comparison.pairs[0]?.outcome).toBe('blank');
    expect(comparison.pairs[0]?.blank).toEqual([join(directory, `${PAIR.app}.light.app.png`)]);
  });

  it('judges the pair once both pictures have a screen in them', async () => {
    await writePair(drawnPicture(), drawnPicture());
    const comparison = await compare(request);
    expect(comparison.pairs[0]?.outcome).toBe('matches');
    expect(runCouldNotDoItsJob(comparison)).toBe(false);
  });
});
