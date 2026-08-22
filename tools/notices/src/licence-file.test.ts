import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { isLicenceFile, licenceTextIn } from './licence-file.js';

/** A directory holding whatever files a test names, and nothing else. */
async function directoryHolding(files: Readonly<Record<string, string>>): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'trellis-notices-'));
  for (const [name, contents] of Object.entries(files)) {
    await writeFile(path.join(directory, name), contents, 'utf8');
  }
  return directory;
}

describe('what counts as a licence file', () => {
  it.each([
    'LICENSE',
    'LICENCE',
    'license',
    'LICENSE.md',
    'LICENSE.txt',
    'LICENSE-MIT.txt',
    'LICENSE.BSD',
    'COPYING',
    'NOTICE',
  ])('takes %s, which is a name a publisher actually uses', (name) => {
    expect(isLicenceFile(name)).toBe(true);
  });

  it.each(['license-check.js', 'licenses.json', 'license.ts', 'readme.md', 'package.json'])(
    'leaves %s alone, because it is source rather than a notice',
    (name) => {
      expect(isLicenceFile(name)).toBe(false);
    },
  );
});

describe('reading a licence text out of a package', () => {
  it('answers with nothing where the package ships no licence file', async () => {
    const directory = await directoryHolding({ 'package.json': '{}' });

    expect(await licenceTextIn(directory)).toBeNull();
  });

  it('answers with nothing where there is no directory to read', async () => {
    expect(await licenceTextIn(null)).toBeNull();
  });

  it('normalises line endings and trims, so two checkouts of one package agree', async () => {
    const directory = await directoryHolding({ LICENSE: '﻿MIT\r\nPermission is granted.\n\n' });

    expect(await licenceTextIn(directory)).toBe('MIT\nPermission is granted.');
  });

  it('joins every licence file a package ships, because a NOTICE travels with its LICENSE', async () => {
    const directory = await directoryHolding({ LICENSE: 'Apache 2.0', NOTICE: 'Copyright 2020.' });

    expect(await licenceTextIn(directory)).toBe('Apache 2.0\n\nCopyright 2020.');
  });

  it('joins them in one order whichever order the file system lists them in', async () => {
    const one = await directoryHolding({ NOTICE: 'second', LICENSE: 'first' });
    const other = await directoryHolding({ LICENSE: 'first', NOTICE: 'second' });

    expect(await licenceTextIn(one)).toBe(await licenceTextIn(other));
  });
});
