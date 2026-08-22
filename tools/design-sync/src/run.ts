import path from 'node:path';

import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';
import { argument, REPO_ROOT } from '@trellis/config';

import { explainDrift } from './drift-report.js';
import { generateAll, SUNLIGHT_JSON_PATH, TOKENS_JSON_PATH } from './generate.js';
import { loadSunlightSource } from './sunlight-results.js';
import { loadTokenSource } from './token-document.js';

/**
 * What this generator calls things. The behaviour is `runArtefactCommand`.
 *
 * The check is offline on purpose. Comparing against the live design project
 * needs a credential, and this repository's continuous integration is
 * deliberately credential-free, so that half runs where the credential already
 * lives. What is checked here is that the three committed artefacts still agree
 * with each other, which is the failure a hand edit produces.
 */
const COMMAND: ArtefactCommand = {
  writeWord: 'pull',
  usage:
    'usage: design-sync <pull|check> [--from <path to tokens.json>] [--sunlight <path to sunlight-results.json>]',
  agrees: (count) => `${String(count)} generated design-token artefacts agree. No drift.`,
  stale: 'Generated design-token artefacts are out of date or were edited by hand:',
  regenerate: 'pnpm design:pull',
};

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
 * Where the sunlight measurements are read from.
 *
 * The same rule as the token file, and a separate flag because the design
 * system keeps them as two files: the token document is what the system
 * declares, and the results file is what its own sunlight check measured.
 *
 * @param argv - The process argument vector.
 * @returns The absolute path to read.
 */
export function sunlightPathFrom(argv: readonly string[]): string {
  const requested = argument('sunlight', argv);
  return requested === undefined
    ? path.join(REPO_ROOT, SUNLIGHT_JSON_PATH)
    : path.resolve(requested);
}

/**
 * Runs the design-sync command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => {
    const source = await loadTokenSource(sourcePathFrom(argv));
    const sunlight = await loadSunlightSource(sunlightPathFrom(argv));
    const artefacts = await generateAll(source, sunlight);
    return {
      artefacts,
      summary: `\nTokens ${source.document.name} version ${source.document.version}.`,
      explain: async (drifted) => explainDrift(artefacts, drifted),
    };
  });
}
