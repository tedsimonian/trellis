import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PROTOTYPE_SURFACES } from './surfaces.js';
import { cardFiles, CARDS_DIRECTORY, closureIn, SHARED_STYLESHEET } from './vendored-cards.js';

/**
 * The vendored cards are what `pnpm shots compare` judges the app against, so a
 * card the catalogue names and the repository does not hold is a surface with
 * no reference at all.
 *
 * It fails here rather than at capture time because the capture needs a browser
 * and a dev server and CI runs neither, so the branch that adds a catalogue
 * entry pointed at a card nobody vendored is the branch this has to stop.
 *
 * It is the same shape `frozen-together.test.ts` takes over the baseline: walk
 * what is really on the disk in the pure suite, rather than trusting that the
 * command which wrote it was run.
 */
describe('the vendored cards', () => {
  it('hold every card the catalogue names, and every asset those cards load', async () => {
    await expect(closureIn(CARDS_DIRECTORY)).resolves.toEqual(
      expect.arrayContaining([...cardFiles()]),
    );
  });

  it('hold the shared stylesheet, which is what stops a picture of unstyled markup', async () => {
    await expect(closureIn(CARDS_DIRECTORY)).resolves.toContain(SHARED_STYLESHEET);
  });

  /**
   * A file nothing reads is a stale card sitting in the directory looking like
   * coverage, which is what `pnpm cards:pull` takes out on every refresh.
   */
  it('hold nothing the comparison does not read', async () => {
    const closure = new Set(await closureIn(CARDS_DIRECTORY));
    const held = await readdir(CARDS_DIRECTORY);

    expect(held.filter((name) => !closure.has(name))).toEqual([]);
  });

  /**
   * Every card asks for the stylesheet by name.
   *
   * The browser asserts the palette is really in force before any picture is
   * trusted, and this is the cheap half of the same question: a card vendored
   * without its `<link>` would photograph as a white page.
   */
  it('are each drawn on the shared stylesheet', async () => {
    for (const file of cardFiles()) {
      const source = await readFile(join(CARDS_DIRECTORY, file), 'utf8');

      expect(source).toContain(`href="${SHARED_STYLESHEET}"`);
    }
  });

  /** A catalogue entry with a card names a specimen on it, or nothing is cut out. */
  it('are named by entries that also name a specimen', () => {
    for (const surface of PROTOTYPE_SURFACES) {
      if (surface.card === undefined) continue;

      expect(surface.card.specimen, surface.name).not.toBe('');
    }
  });
});
