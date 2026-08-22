import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { GeneratedArtefact } from './artefact.js';
import { runArtefactCommand, type ArtefactCommand } from './command.js';

/** A command shaped like the three real ones, saying nothing a real one would not. */
const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: example <generate|check>',
  agrees: (count) => `${String(count)} artefacts agree. No drift.`,
  stale: 'The artefacts are out of date or were edited by hand:',
  regenerate: 'pnpm example:generate',
};

/** One artefact, already in the shape the formatter would leave it in. */
const FORMATTED = 'export const answer = 42;\n';

/** What the command printed, so a test can read it back without it reaching the terminal. */
let printed: {
  readonly log: ReturnType<typeof vi.spyOn>;
  readonly error: ReturnType<typeof vi.spyOn>;
};

beforeEach(() => {
  printed = {
    log: vi.spyOn(console, 'log').mockImplementation(() => undefined),
    error: vi.spyOn(console, 'error').mockImplementation(() => undefined),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * An artefact addressed the way `writeArtefact` addresses one, but landing
 * outside the repository.
 *
 * Every artefact path is relative to the repository root, so a test that wants a
 * scratch file has to state the way back out. Writing a real file is the point:
 * the write mode is what a generator does most of the time.
 *
 * @param contents - What the generator produced.
 * @returns The absolute path it will land on, and the artefact itself.
 */
async function scratchArtefact(
  contents: string,
): Promise<{ readonly file: string; readonly artefact: GeneratedArtefact }> {
  const directory = await mkdtemp(path.join(tmpdir(), 'trellis-artefact-'));
  const file = path.join(directory, 'artefact.ts');
  return { file, artefact: { path: path.relative(REPO_ROOT, file), contents } };
}

/** Runs the command over one artefact, which is all any test here needs. */
async function runOver(
  word: string | null,
  artefact: GeneratedArtefact,
  summary?: string,
): Promise<number> {
  const argv = word === null ? ['node', 'cli'] : ['node', 'cli', word];
  const run =
    summary === undefined ? { artefacts: [artefact] } : { artefacts: [artefact], summary };
  return runArtefactCommand(argv, COMMAND, () => Promise.resolve(run));
}

describe('the word a generator is asked for', () => {
  it('writes by default, because that is what changing the source wants', async () => {
    const { file, artefact } = await scratchArtefact(FORMATTED);

    const code = await runOver(null, artefact);

    expect(code).toBe(0);
    expect(await readFile(file, 'utf8')).toBe(FORMATTED);
  });

  it('refuses a word it does not know, and does no work at all', async () => {
    const produce = vi.fn();

    const code = await runArtefactCommand(['node', 'cli', 'chek'], COMMAND, produce);

    expect(code).toBe(2);
    expect(produce).not.toHaveBeenCalled();
    expect(printed.error).toHaveBeenCalledWith(COMMAND.usage);
  });
});

describe('writing', () => {
  it('formats before writing, so the formatter and the check cannot disagree', async () => {
    const { file, artefact } = await scratchArtefact('export const answer=42');

    await runOver('generate', artefact);

    expect(await readFile(file, 'utf8')).toBe(FORMATTED);
  });

  it('says what it read, when the generator has something to say about it', async () => {
    const { artefact } = await scratchArtefact(FORMATTED);

    await runOver('generate', artefact, '\n1 source, 1 artefact.');

    expect(printed.log).toHaveBeenCalledWith('\n1 source, 1 artefact.');
  });
});

describe('checking', () => {
  it('agrees when every artefact is what the file on disk already holds', async () => {
    const { artefact } = await scratchArtefact(FORMATTED);
    await runOver('generate', artefact);

    const code = await runOver('check', artefact);

    expect(code).toBe(0);
    expect(printed.log).toHaveBeenCalledWith('1 artefacts agree. No drift.');
  });

  it('refuses a file that is no longer what the source would produce', async () => {
    const { artefact } = await scratchArtefact(FORMATTED);
    await runOver('generate', artefact);

    const code = await runOver('check', { ...artefact, contents: 'export const answer = 43;\n' });

    expect(code).toBe(1);
    expect(printed.error).toHaveBeenCalledWith(`${COMMAND.stale}\n`);
    expect(printed.error).toHaveBeenCalledWith(
      '\nRun `pnpm example:generate` and commit the result.',
    );
  });

  it('refuses a file that was never written', async () => {
    const { artefact } = await scratchArtefact(FORMATTED);

    expect(await runOver('check', artefact)).toBe(1);
  });
});

describe('explaining a drift', () => {
  it('says what differs under the file list, when the generator can', async () => {
    const { artefact } = await scratchArtefact(FORMATTED);
    await runOver('generate', artefact);
    const explain = vi.fn(() => Promise.resolve(['  the answer moved from 42 to 43']));

    const code = await runArtefactCommand(['node', 'cli', 'check'], COMMAND, () =>
      Promise.resolve({
        artefacts: [{ ...artefact, contents: 'export const answer = 43;\n' }],
        explain,
      }),
    );

    expect(code).toBe(1);
    expect(explain).toHaveBeenCalledWith([artefact.path]);
    expect(printed.error).toHaveBeenCalledWith('  the answer moved from 42 to 43');
  });

  it('asks for no explanation when nothing drifted', async () => {
    const { artefact } = await scratchArtefact(FORMATTED);
    await runOver('generate', artefact);
    const explain = vi.fn(() => Promise.resolve(['unreachable']));

    const code = await runArtefactCommand(['node', 'cli', 'check'], COMMAND, () =>
      Promise.resolve({ artefacts: [artefact], explain }),
    );

    expect(code).toBe(0);
    expect(explain).not.toHaveBeenCalled();
  });
});
