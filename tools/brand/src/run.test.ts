import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { run } from './run.js';

/**
 * What the command does with its arguments.
 *
 * `generate` and `check` are deliberately not exercised here. Both read and
 * write the repository's own files, so a test of either would either rewrite
 * the committed mark or repeat what `pnpm brand:check` already runs in
 * continuous integration. `preview` writes wherever it is told, so it is the
 * word that can be run for real.
 */

/** How the argument vector reaches a command: the runtime, the script, then the words. */
function argv(...words: readonly string[]): readonly string[] {
  return ['node', 'cli.ts', ...words];
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a word the command does not know', () => {
  it('refuses rather than falling back to writing the repository', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(await run(argv('regenrate'))).toBe(2);
    expect(said.mock.calls[0]?.[0]).toContain('usage: brand');
  });

  it('says every word it does accept, so the usage line cannot go stale', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await run(argv('regenrate'));

    const usage = String(said.mock.calls[0]?.[0]);
    for (const word of ['generate', 'check', 'preview']) expect(usage).toContain(word);
  });
});

describe('the preview word', () => {
  it('photographs the mark into the directory it was given', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const directory = await mkdtemp(path.join(os.tmpdir(), 'trellis-brand-'));
    try {
      expect(await run(argv('preview', directory))).toBe(0);

      const written = await readdir(directory);
      expect(written.length).toBeGreaterThan(0);
      expect(written.every((file) => file.endsWith('.png'))).toBe(true);
      expect(written).toContain('launcher-circle-light-1x.png');
      expect(written).toContain('splash-dark-1x.png');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
