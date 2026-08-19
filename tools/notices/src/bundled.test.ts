import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { BUNDLED_IDS, bundledNotices, unclaimedFonts } from './bundled.js';

/**
 * The four things `docs/licensing.md` records as reaching an installed build
 * that no dependency tree names. They are checked against the files themselves,
 * because that is the whole claim: nothing about them is written down twice.
 */

/** Where the bundled faces and their licence files live, from the repository root. */
const FONT_DIR = 'apps/app/assets/fonts';

describe('the things the app carries that are not packages', () => {
  it('states the four `docs/licensing.md` records, and no fifth', async () => {
    const notices = await bundledNotices();

    expect(notices.map((notice) => notice.id)).toStrictEqual([
      'source-serif-4',
      'google-sans',
      'google-mark',
      'open-meteo',
    ]);
    expect([...BUNDLED_IDS].sort()).toStrictEqual(
      [...notices.map((notice) => notice.id ?? '')].sort(),
    );
  });

  it('quotes each licence file byte for byte, rather than restating it', async () => {
    const notices = await bundledNotices();
    const serif = notices.find((notice) => notice.id === 'source-serif-4');
    const committed = await readFile(
      path.join(REPO_ROOT, FONT_DIR, 'SourceSerif4-LICENSE.md'),
      'utf8',
    );

    expect(serif?.text).toBe(committed.trim());
  });

  it('reads every figure about a face off the face, so nothing here can go stale', async () => {
    const notices = await bundledNotices();
    const sans = notices.find((notice) => notice.id === 'google-sans');

    expect(sans?.name).toBe('Google Sans Medium');
    expect(sans?.version).toBe('13.002');
    expect(sans?.copyright).toContain('The Google Sans Project Authors');
  });

  it('leaves a version and a copyright off the two things that have neither', async () => {
    const notices = await bundledNotices();
    const stated = notices.filter((notice) => notice.text === null);

    expect(stated.map((notice) => notice.id)).toStrictEqual(['google-mark', 'open-meteo']);
    for (const notice of stated) {
      expect(notice.version).toBeNull();
      expect(notice.origin).toMatch(/^https:\/\//);
    }
  });

  it('claims every font the app bundles, so a third face cannot ship silent', async () => {
    // A third face arrives as a file in the assets folder and gets registered,
    // and nothing else in the repository would notice that it shipped without
    // the notice its licence asks for. `bundledNotices` refuses an unclaimed
    // one; this is the same claim, as a named test rather than a thrown
    // generator.
    const entries = await readdir(path.join(REPO_ROOT, FONT_DIR), { withFileTypes: true });
    const fonts = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.ttf'));

    expect(fonts).toHaveLength(2);
    expect(await unclaimedFonts()).toStrictEqual([]);
  });
});
