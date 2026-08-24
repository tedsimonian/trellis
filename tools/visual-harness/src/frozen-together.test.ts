import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO_ROOT } from '@trellis/config';

import { pictureNamedBy, readReading } from './words.js';

/**
 * The checked-in baseline is one freeze, and this is what says so.
 *
 * **A picture and the reading beside it must have been written by one capture,
 * and this test is the thing that makes that a rule rather than a habit.** The
 * comparison refuses a pair whose halves were frozen apart, and that refusal is
 * only reached by somebody who runs the comparison; nothing about it stops a
 * half-freeze being committed. This runs in `pnpm test`, which CI runs on every
 * pull request, so a baseline whose two halves came from two moments fails the
 * branch that carries it.
 *
 * It is worth the check because it has already happened. On 24 August 2026 all
 * 134 baseline readings were written sixteen commits after the pictures they sit
 * beside: `pnpm shots baseline` had been run and only the readings committed.
 * The pictures of `garden-allotment`, `season-sheet-garden` and the three
 * account surfaces still drew copy the app had stopped writing, and the readings
 * beside them already held the new copy, so the comparison read the new sentence
 * against itself on both sides and reported all 134 pairs as matching.
 *
 * The head cannot stop a person hand-writing a digest, and nothing here pretends
 * to. What it stops is forgetting, which is what actually happened.
 */

/** Where the frozen pictures and their readings are. */
const BASELINE = join(REPO_ROOT, 'tools/visual-harness/baseline');

/** How a picture is named. */
const PICTURE = '.png';

/** How the reading beside it is named, which is the same stem. */
const READING = '.txt';

/**
 * Every stem the baseline holds, from either half of a pair.
 *
 * @returns The stems, sorted, so a failure names them in a stable order.
 */
async function frozenStems(): Promise<readonly string[]> {
  const files = await readdir(BASELINE);
  const stems = new Set<string>();
  for (const file of files) {
    if (file.endsWith(PICTURE)) stems.add(file.slice(0, -PICTURE.length));
    if (file.endsWith(READING)) stems.add(file.slice(0, -READING.length));
  }
  return [...stems].sort();
}

/**
 * What is wrong with one frozen pair, or null where the two are one capture.
 *
 * @param stem - The name the picture and its reading share.
 * @returns The sentence naming the fault, or null.
 */
async function frozenApart(stem: string): Promise<string | null> {
  const reading = await readReading(join(BASELINE, `${stem}${READING}`));
  if (reading === null) {
    return `${stem}: there is no reading beside the picture, or it names no picture`;
  }
  const picture = await heldPicture(stem);
  if (picture === null) return `${stem}: the reading is here and the picture it names is not`;
  if (pictureNamedBy(picture) === reading.picture) return null;
  return `${stem}: the reading was read off another picture than the one beside it`;
}

/**
 * The bytes of one frozen picture.
 *
 * @param stem - The name it shares with its reading.
 * @returns The bytes, or null where there is no picture under that name.
 */
async function heldPicture(stem: string): Promise<Uint8Array | null> {
  try {
    return await readFile(join(BASELINE, `${stem}${PICTURE}`));
  } catch {
    return null;
  }
}

describe('every frozen pair', () => {
  it('is a picture and a reading of that same picture, written by one capture', async () => {
    const apart = await Promise.all((await frozenStems()).map(frozenApart));

    expect(apart.filter((fault) => fault !== null)).toEqual([]);
  });

  /**
   * A baseline of nothing would pass every claim above it, and a comparison over
   * an empty baseline reports every pair as missing rather than as clean, so
   * this is belt rather than braces. It is here because the check above is a
   * sweep, and a sweep of nothing is the one way a sweep lies.
   */
  it('is there at all', async () => {
    expect((await frozenStems()).length).toBeGreaterThan(0);
  });
});
