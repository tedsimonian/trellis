import path from 'node:path';

import { driftedArtefacts, writeArtefact, type GeneratedArtefact } from '@trellis/artefacts';
import { argument, REPO_ROOT } from '@trellis/config';

import { generateAll, TOKENS_JSON_PATH } from './generate.js';
import { loadTokenSource, type TokenSource } from './token-document.js';

/** Writes every artefact over the copy in the repository. */
async function runPull(
  source: TokenSource,
  artefacts: readonly GeneratedArtefact[],
): Promise<number> {
  for (const artefact of artefacts) {
    await writeArtefact(artefact);
    console.log(`wrote ${artefact.path}`);
  }
  console.log(`\nTokens ${source.document.name} version ${source.document.version}.`);
  return 0;
}

/**
 * Reports any artefact on disk that the committed token file would not produce.
 *
 * Offline on purpose. Comparing against the live design project needs a
 * credential, and this repository's continuous integration is deliberately
 * credential-free, so that half runs where the credential already lives. What
 * is checked here is that the three committed artefacts still agree with each
 * other, which is the failure a hand edit produces.
 */
async function runCheck(
  _source: TokenSource,
  artefacts: readonly GeneratedArtefact[],
): Promise<number> {
  const drifted = await driftedArtefacts(artefacts);
  if (drifted.length === 0) {
    console.log(`${String(artefacts.length)} generated design-token artefacts agree. No drift.`);
    return 0;
  }

  console.error('Generated design-token artefacts are out of date or were edited by hand:\n');
  for (const file of drifted) {
    console.error(`  ${file}`);
  }
  console.error('\nRun `pnpm design:pull` and commit the result.');
  return 1;
}

/** What the command can be asked to do, keyed by the word that asks for it. */
const MODES = { pull: runPull, check: runCheck } as const;

/** One of the words `MODES` is keyed by. */
export type Mode = keyof typeof MODES;

/** The exit code a mode the command does not know produces. */
const USAGE_EXIT_CODE = 2;

/**
 * Reads the mode off the argument vector.
 *
 * Pulling is the default, because that is what someone regenerating the package
 * wants and `check` is what continuous integration asks for.
 *
 * @param argv - The process argument vector, injected so this is testable.
 * @returns The mode, or null when the word is not one this command knows.
 */
export function modeFrom(argv: readonly string[]): Mode | null {
  const requested = argv[2] ?? 'pull';
  return requested === 'pull' || requested === 'check' ? requested : null;
}

/**
 * Where the token file is read from.
 *
 * The default is the committed copy, which is what regenerating after a change
 * to this generator needs, and what `check` always reads. A fresh pull passes
 * `--from` with the file taken out of the design project.
 *
 * **Who runs a fresh pull.** Firstmate, and only firstmate, because it is the
 * only party that touches the captain's design project. The pull itself is one
 * `DesignSync.get_file` call written to a path; this command takes it from
 * there, so no credential is needed to regenerate or to check.
 *
 * @param argv - The process argument vector.
 * @returns The absolute path to read.
 */
export function sourcePathFrom(argv: readonly string[]): string {
  const requested = argument('from', argv);
  return requested === undefined ? path.join(REPO_ROOT, TOKENS_JSON_PATH) : path.resolve(requested);
}

/**
 * Runs the design-sync command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  const mode = modeFrom(argv);
  if (mode === null) {
    console.error('usage: design-sync <pull|check> [--from <path to tokens.json>]');
    return USAGE_EXIT_CODE;
  }

  const source = await loadTokenSource(sourcePathFrom(argv));
  return MODES[mode](source, await generateAll(source));
}
