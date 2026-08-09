import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';

import { generateAll } from './generate.js';

/**
 * What this generator calls things. The behaviour is `runArtefactCommand`.
 *
 * The season is deterministic because every input is committed: the space
 * fixture, the crop records, the climate cell and the weather recording. So a
 * file that no longer matches means one of those moved without a regeneration,
 * or the file was edited by hand, and both are refused.
 */
const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: season-seed <generate|check>',
  agrees: () => 'The seeded season matches the curated data. No drift.',
  stale: 'The seeded season is out of date or was edited by hand:',
  regenerate: 'pnpm seed:generate',
};

/**
 * Runs the season-seed command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => ({ artefacts: await generateAll() }));
}
