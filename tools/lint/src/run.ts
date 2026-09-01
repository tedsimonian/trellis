import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';

import { SOURCES_PER_CHUNK, lintChunks, type Chunk } from './chunks.js';
import { treeOf, type DirectoryEntry } from './tree.js';

/**
 * The two flags that make a chunk of named paths behave as `.` behaves.
 *
 * ESLint reports a path it finds nothing in, and it warns about a path it was
 * handed and then ignored. Neither can happen when it is given the repository
 * root, because then it does the globbing itself and never names a file it will
 * not read. A chunk names paths, so both happen: `data` and `docs` hold nothing
 * it lints, and `turbo.json` and `pnpm-lock.yaml` are files it is handed and
 * ignores.
 *
 * So these two restore the output `eslint .` produces rather than changing it.
 * Neither can hide a rule, and every path a chunk names is read off the
 * filesystem rather than written down, so neither can hide a typo either.
 */
const AS_IF_GIVEN_THE_ROOT = ['--no-error-on-unmatched-pattern', '--no-warn-ignored'];

/** The repository root, which is where `pnpm run lint` is run from. */
const ROOT = '.';

/**
 * Lists one directory off the real filesystem.
 *
 * @param path - The directory, relative to the repository root.
 * @returns Its entries.
 */
function readDirectory(path: string): readonly DirectoryEntry[] {
  return readdirSync(path, { withFileTypes: true }).map((entry) => ({
    name: entry.name,
    directory: entry.isDirectory(),
  }));
}

/**
 * Where ESLint's own entry point is, resolved rather than guessed, so a pnpm
 * store layout is none of this tool's business.
 *
 * @returns The absolute path to `eslint/bin/eslint.js`.
 */
function eslintEntry(): string {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve('eslint/package.json')), 'bin', 'eslint.js');
}

/**
 * Runs one chunk in a process of its own and waits for it.
 *
 * A process per chunk is the point of the whole tool: the TypeScript programs a
 * chunk loads are freed when it exits, so the peak is the largest chunk rather
 * than the repository.
 *
 * @param chunk - The paths this process is given.
 * @param forwarded - Flags the caller passed through, such as `--fix`.
 * @returns The exit code ESLint reported.
 */
async function lintChunk(chunk: Chunk, forwarded: readonly string[]): Promise<number> {
  const args = [eslintEntry(), ...chunk.paths, ...AS_IF_GIVEN_THE_ROOT, ...forwarded];
  const child = spawn(process.execPath, args, { stdio: 'inherit' });
  return new Promise<number>((resolve) => {
    child.on('close', (code, signal) => {
      resolve(code ?? failedOn(signal));
    });
  });
}

/**
 * The exit code for a process that was killed rather than exiting.
 *
 * @param signal - The signal it died on.
 * @returns A non-zero code, which is what the gate reads.
 */
function failedOn(signal: NodeJS.Signals | null): number {
  process.stderr.write(`eslint was killed by ${signal ?? 'an unknown signal'}\n`);
  return 1;
}

/**
 * Every chunk, one after another, and the worst exit code any of them reported.
 *
 * They run one at a time on purpose. Running them at once would put every
 * TypeScript program back in memory at the same moment, which is the thing this
 * tool exists to stop.
 *
 * Every chunk runs even after one fails, because `eslint .` reports every
 * problem in the repository and this has to report the same set.
 *
 * @param chunks - The chunks, in the order they were packed.
 * @param forwarded - Flags the caller passed through.
 * @returns The exit code for the whole run.
 */
async function lintEachChunk(
  chunks: readonly Chunk[],
  forwarded: readonly string[],
): Promise<number> {
  let worst = 0;
  for (const [index, chunk] of chunks.entries()) {
    process.stdout.write(
      `lint ${String(index + 1)} of ${String(chunks.length)}, ${String(chunk.sources)} files\n`,
    );
    worst = Math.max(worst, await lintChunk(chunk, forwarded));
  }
  return worst;
}

/**
 * Refuses an argument that is not a flag.
 *
 * This command lints the repository, so a path argument would be added to every
 * chunk and linted as many times as there are chunks. Refusing is the honest
 * answer: run `eslint` directly to lint one path. A flag that takes a value has
 * to be written `--flag=value` for the same reason.
 *
 * @param forwarded - The arguments after the script's own name.
 * @returns The offending argument, or undefined where they are all flags.
 */
function firstNonFlag(forwarded: readonly string[]): string | undefined {
  return forwarded.find((argument) => !argument.startsWith('-'));
}

/**
 * Runs the whole lint.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const forwarded = argv.slice(2);
  const stray = firstNonFlag(forwarded);
  if (stray !== undefined) {
    process.stderr.write(
      `pnpm run lint lints the whole repository and takes flags only, so it cannot take "${stray}".\n` +
        'Run eslint directly to lint one path, and write a flag that takes a value as --flag=value.\n',
    );
    return 2;
  }
  return lintEachChunk(lintChunks(treeOf(readDirectory, ROOT), SOURCES_PER_CHUNK), forwarded);
}
