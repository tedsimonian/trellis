import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';

import { generateAll } from './generate.js';

/**
 * What this generator calls things. The behaviour is `runArtefactCommand`.
 *
 * The list is deterministic because every input is pinned: the dependency tree
 * comes out of `pnpm-lock.yaml`, each licence text out of the package on disk,
 * and the bundled half out of files this repository commits. So a file that no
 * longer matches means a dependency moved without a regeneration, a bundled
 * asset changed, or the file was edited by hand, and all three are refused.
 */
const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: notices <generate|check>',
  agrees: () => 'The third-party notices match the dependency tree. No drift.',
  stale: 'The third-party notices are out of date or were edited by hand:',
  regenerate: 'pnpm notices:generate',
};

/**
 * Runs the notices command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => ({ artefacts: await generateAll() }));
}
