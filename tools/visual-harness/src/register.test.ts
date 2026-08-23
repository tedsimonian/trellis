import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { anythingDrifted, compare, coverageOf, runCouldNotDoItsJob } from './compare.js';
import { captureFileName, DEVICE_HEIGHT, DEVICE_WIDTH, wordsFileName } from './device.js';
import { canvasOf, fill, writeRaster, type Canvas } from './raster.js';
import {
  appliesTo,
  authorityOf,
  excludedShare,
  regionOf,
  registerFaults,
  type Divergence,
} from './register.js';
import { writeWords } from './words.js';

/**
 * The register is the one part of this instrument that can lie, so it is the
 * part with the most held against it.
 *
 * Every entry excuses a real difference, and an excused difference is a
 * difference nobody will look at again. Three things therefore have to be true
 * of it and are proved here rather than trusted: an entry names a pair the
 * comparison actually judges, it carries an authority that can be read, and it
 * stops being an exemption the moment the two sides agree about the region it
 * covers. That last one is the one that rots quietly: a defect gets fixed, the
 * entry that excused it stays, and from then on it is masking whatever lands in
 * the same place next.
 *
 * The staleness half is proved end to end through `compare` over two pictures
 * written for the purpose, because staleness is a fact about pixels and no
 * amount of reasoning over the entry alone can produce it.
 */

/** What both sides of every pair here say, so that only the pictures differ. */
const WORDS = 'Today\nSow the radish outdoors';

/** A colour the whole of both pictures is painted, so that only the band differs. */
const GROUND = [244, 240, 232] as const;

/** What the app's picture paints its band, far enough from the ground to fail. */
const DRIFTED = [40, 40, 44] as const;

/** How many rows one stripe of the drifted band takes. */
const STRIPE = 4;

/** Where the two pictures are made to disagree: the foot of the screen. */
const BAND = { x: 0, y: 600, width: DEVICE_WIDTH, height: DEVICE_HEIGHT - 600 };

/** A part of the screen the two pictures agree about, which is what makes an entry stale. */
const AGREEING = { x: 0, y: 0, width: DEVICE_WIDTH, height: 100 };

/**
 * A mark every picture here carries, in the same place and the same colour.
 *
 * Not part of what this file is about. The comparison refuses a picture of one
 * flat colour, because that is what a capture of a page that drew no screen
 * looks like, so a stand-in painted entirely in one colour would be refused
 * before any register entry was read. It sits between `AGREEING` and `BAND` so
 * that it is inside neither, and it is identical on both sides so that nothing
 * measured below moves because of it.
 */
const DRAWN_MARK = { x: 16, y: 200, width: 120, height: 24 };

/** The entry that excuses the band, which is the difference that is really there. */
const REAL: Divergence = {
  surface: 'tasks',
  says: 'The foot of the screen is painted differently on purpose.',
  region: BAND,
  authority: { pullRequest: 1 },
};

/** The entry that excuses a part of the screen the two sides agree about. */
const ROTTEN: Divergence = {
  surface: 'tasks',
  says: 'The head of the screen was once different and is not any more.',
  region: AGREEING,
  authority: { captain: 'settled in conversation', on: '2026-08-14' },
};

describe('an entry on its own', () => {
  it('speaks about a picture of its own surface', () => {
    expect(appliesTo(REAL, { surface: 'tasks', theme: 'light', width: DEVICE_WIDTH })).toBe(true);
    expect(appliesTo(REAL, { surface: 'diary', theme: 'light', width: DEVICE_WIDTH })).toBe(false);
  });

  it('speaks about one palette when it names one', () => {
    const dark: Divergence = { ...REAL, theme: 'dark' };
    expect(appliesTo(dark, { surface: 'tasks', theme: 'dark', width: DEVICE_WIDTH })).toBe(true);
    expect(appliesTo(dark, { surface: 'tasks', theme: 'light', width: DEVICE_WIDTH })).toBe(false);
  });

  it('speaks about one width when it names one, the way it speaks about one palette', () => {
    const wide: Divergence = { ...REAL, width: 707 };
    expect(appliesTo(wide, { surface: 'tasks', theme: 'light', width: 707 })).toBe(true);
    expect(appliesTo(wide, { surface: 'tasks', theme: 'light', width: DEVICE_WIDTH })).toBe(false);
  });

  it('takes the whole picture when it names no region, at the picture own size', () => {
    const whole: Divergence = {
      surface: 'tasks',
      says: 'All of it.',
      authority: { pullRequest: 1 },
    };
    expect(regionOf(whole, 707, 823)).toEqual({ x: 0, y: 0, width: 707, height: 823 });
    expect(excludedShare(whole, 707, 823)).toBe(1);
  });

  it('states its share of the picture, so a heavy entry cannot hide', () => {
    const share = excludedShare(REAL, DEVICE_WIDTH, DEVICE_HEIGHT);
    expect(share).toBeCloseTo((DEVICE_HEIGHT - 600) / DEVICE_HEIGHT, 6);
  });

  it('names its authority in a phrase a report can print', () => {
    expect(authorityOf({ pullRequest: 42 })).toBe('pull request #42');
    expect(authorityOf({ captain: 'said so', on: '2026-08-14' })).toBe('the captain, 2026-08-14');
  });
});

describe('what the register refuses to hold', () => {
  const paired = new Set(['tasks']);

  it('accepts a sound entry silently', () => {
    expect(registerFaults([REAL], paired)).toEqual([]);
  });

  it('refuses an entry about a surface no pair judges', () => {
    const orphan: Divergence = { ...REAL, surface: 'account' };
    expect(registerFaults([orphan], paired)).toEqual([
      'account is not a surface the comparison judges, so this entry can never apply',
    ]);
  });

  it('refuses an entry that says nothing', () => {
    expect(registerFaults([{ ...REAL, says: '   ' }], paired)).toContain(
      'tasks says nothing about what differs',
    );
  });

  it('refuses an authority that is not a real pull request', () => {
    expect(registerFaults([{ ...REAL, authority: { pullRequest: 0 } }], paired)).toContain(
      'tasks carries no authority that can be read',
    );
  });

  it('refuses the captain word without the day it was given', () => {
    const undated: Divergence = { ...REAL, authority: { captain: 'said so', on: 'last week' } };
    expect(registerFaults([undated], paired)).toContain(
      'tasks carries no authority that can be read',
    );
  });

  it('refuses a region that falls outside the picture it is written for', () => {
    const outside: Divergence = { ...REAL, region: { x: 0, y: 700, width: 412, height: 200 } };
    expect(registerFaults([outside], paired)).toContain(
      `tasks names a region outside the ${DEVICE_WIDTH} by ${DEVICE_HEIGHT} picture it is written for`,
    );
  });

  it('refuses a region with nothing in it', () => {
    const empty: Divergence = { ...REAL, region: { x: 10, y: 10, width: 0, height: 40 } };
    expect(registerFaults([empty], paired)).toContain('tasks names a region with no area');
  });
});

describe('a register read against real pictures', () => {
  let directory = '';
  let baseline = '';

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'trellis-register-'));
    baseline = await mkdtemp(join(tmpdir(), 'trellis-register-frozen-'));
    const ground = (): Canvas => {
      const canvas = canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, GROUND);
      fill(canvas, DRAWN_MARK, DRIFTED);
      return canvas;
    };
    const proto = ground();
    const striped = ground();
    for (let row = BAND.y; row < BAND.y + BAND.height; row += STRIPE * 2) {
      fill(striped, { x: BAND.x, y: row, width: BAND.width, height: STRIPE }, DRIFTED);
    }
    const repainted = ground();
    fill(repainted, BAND, DRIFTED);
    for (const surface of ['tasks', 'you']) {
      await writeRaster(join(baseline, captureFileName(surface, 'light', 'app')), proto);
      // Both sides say the same thing, so that everything measured here is a
      // fact about the pictures. `words.test.ts` is where the other axis lives.
      for (const where of [baseline, directory]) {
        await writeWords(join(where, wordsFileName(surface, 'light', 'app')), WORDS);
      }
    }
    await writeRaster(join(directory, captureFileName('tasks', 'light', 'app')), striped);
    await writeRaster(join(directory, captureFileName('you', 'light', 'app')), repainted);
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
    await rm(baseline, { recursive: true, force: true });
  });

  /**
   * Runs one comparison of the two pictures written above.
   *
   * @param register - The register to read.
   * @returns What the run came to.
   */
  const run = async (register: readonly Divergence[], surface = 'tasks') =>
    await compare({
      directory,
      baseline,
      surfaces: [surface],
      themes: ['light'],
      widths: [DEVICE_WIDTH],
      register,
    });

  it('sees the difference when nothing excuses it', async () => {
    const comparison = await run([]);
    expect(comparison.pairs[0]?.outcome).toBe('drifted');
    expect(anythingDrifted(comparison)).toBe(true);
  });

  it('does not let drift alone make the run untrustworthy', async () => {
    const comparison = await run([]);
    expect(anythingDrifted(comparison)).toBe(true);
    expect(runCouldNotDoItsJob(comparison)).toBe(false);
  });

  it('excuses exactly the region an entry names, and says it did', async () => {
    const comparison = await run([REAL]);
    const pair = comparison.pairs[0];
    expect(pair?.outcome).toBe('matches');
    expect(pair?.exclusions).toHaveLength(1);
    expect(pair?.exclusions[0]?.entry.says).toBe(REAL.says);
    expect(pair?.exclusions[0]?.stale).toBe(false);
    expect(comparison.stale).toEqual([]);
  });

  it('reports an entry whose region the two sides now agree about', async () => {
    const comparison = await run([REAL, ROTTEN]);
    expect(comparison.stale).toEqual([ROTTEN]);
    expect(runCouldNotDoItsJob(comparison)).toBe(true);
  });

  it('fails the run on a stale entry even though every pair matched', async () => {
    const comparison = await run([REAL, ROTTEN]);
    expect(comparison.pairs.every((pair) => pair.outcome === 'matches')).toBe(true);
    expect(anythingDrifted(comparison)).toBe(false);
    expect(runCouldNotDoItsJob(comparison)).toBe(true);
  });

  it('counts what it judged and what it excused whole', async () => {
    const counts = coverageOf(await run([REAL]));
    expect(counts).toMatchObject({ compared: 1, matched: 1, excluded: 0, missing: 0, widths: 1 });
  });

  it('counts a pair the register excused whole apart from the ones it judged', async () => {
    const whole: Divergence = {
      surface: 'tasks',
      says: 'All of it.',
      authority: { pullRequest: 1 },
    };
    const counts = coverageOf(await run([whole]));
    expect(counts).toMatchObject({ compared: 0, matched: 0, excluded: 1 });
  });

  /**
   * A blind spot, written down rather than left to be discovered.
   *
   * Structural similarity scores a flat region against a flat region on its
   * luminance term alone, and that term is deliberately forgiving. So a fifth of
   * the screen repainted one flat colour a different flat colour still clears
   * the floor, where the same area given a texture does not. It is the shape of
   * defect this measure is worst at, the README says so, and this is what backs
   * that sentence up.
   */
  it('is blind to a large flat area repainted another flat colour', async () => {
    const comparison = await run([], 'you');
    expect(comparison.pairs[0]?.outcome).toBe('matches');
    expect(comparison.pairs[0]?.measurement?.structure).toBeGreaterThan(0.85);
  });

  it('says which picture is missing rather than passing over it', async () => {
    const comparison = await compare({
      directory,
      baseline,
      surfaces: ['diary'],
      themes: ['light'],
      widths: [DEVICE_WIDTH],
      register: [],
    });
    expect(comparison.pairs[0]?.outcome).toBe('missing');
    expect(comparison.pairs[0]?.absent).toEqual([
      join(baseline, 'diary.light.app.png'),
      join(directory, 'diary.light.app.png'),
      join(baseline, 'diary.light.app.txt'),
      join(directory, 'diary.light.app.txt'),
    ]);
    expect(runCouldNotDoItsJob(comparison)).toBe(true);
  });

  it('fails a run whose picture is missing whether or not it is gating', async () => {
    const comparison = await compare({
      directory,
      baseline,
      surfaces: ['diary'],
      themes: ['light'],
      widths: [DEVICE_WIDTH],
      register: [],
    });
    expect(anythingDrifted(comparison)).toBe(false);
    expect(runCouldNotDoItsJob(comparison)).toBe(true);
  });
});
