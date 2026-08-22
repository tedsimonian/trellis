import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { fontIdentity, readFontIdentity } from './font.js';

/**
 * The reader is held against the two faces this repository actually bundles,
 * rather than against a fixture, because the point of reading a font's own name
 * table is that nothing about these two is written down anywhere else. A test
 * over a synthetic font would prove the parser and not the claim.
 */

/** The two committed faces, from the repository root. */
const SOURCE_SERIF = 'apps/app/assets/fonts/SourceSerif4-Semibold.ttf';
const GOOGLE_SANS = 'apps/app/assets/fonts/GoogleSans-Medium.ttf';

describe('what a bundled font says about itself', () => {
  it('reads the display face the design system sets every narrative surface in', async () => {
    const identity = await readFontIdentity(path.join(REPO_ROOT, SOURCE_SERIF));

    expect(identity.name).toBe('Source Serif 4 Semibold');
    expect(identity.version).toBe('4.005');
    expect(identity.copyright).toContain('Adobe');
    expect(identity.copyright).toContain('Reserved Font Name');
    expect(identity.licenceUrl).toBe('http://scripts.sil.org/OFL');
  });

  it('reads the face Google names for its own button, whose licence file carries no copyright', async () => {
    const identity = await readFontIdentity(path.join(REPO_ROOT, GOOGLE_SANS));

    expect(identity.name).toBe('Google Sans Medium');
    expect(identity.version).toBe('13.002');
    // The whole reason the copyright is read out of the font: `GoogleSans-OFL.txt`
    // is Google's own licence file and states no copyright line at all, so this
    // is the only place the notice the licence asks for exists.
    expect(identity.copyright).toBe(
      'Copyright 2025 The Google Sans Project Authors (github.com/googlefonts/googlesans)',
    );
    expect(identity.licenceUrl).toBe('https://openfontlicense.org');
  });

  it('takes the release number out of the version string and leaves the build tools behind', async () => {
    const identity = await readFontIdentity(path.join(REPO_ROOT, SOURCE_SERIF));

    // The font states `Version 4.005;hotconv 1.1.0;makeotfexe 2.6.0`, and the
    // README beside it records the release as 4.005.
    expect(identity.version).toBe('4.005');
  });
});

describe('a file that is not a font this reader can name', () => {
  it('refuses a file with no name table rather than answering with an empty name', () => {
    // A well-formed sfnt header claiming no tables at all, which is the shortest
    // thing that reaches the name lookup and finds nothing.
    const empty = Buffer.alloc(12);
    empty.writeUInt32BE(0x0001_0000, 0);
    empty.writeUInt16BE(0, 4);

    expect(() => fontIdentity(empty)).toThrow(/states no name of its own/);
  });

  it('reads a real font from its bytes as well as from its path', async () => {
    const bytes = await readFile(path.join(REPO_ROOT, GOOGLE_SANS));

    expect(fontIdentity(bytes).name).toBe('Google Sans Medium');
  });
});
