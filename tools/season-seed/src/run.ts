import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';

import { generateAll } from './generate.js';

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: season-seed <generate|check>',
  agrees: () => 'The seeded season matches the curated data. No drift.',
  stale: 'The seeded season is out of date or was edited by hand:',
  regenerate: 'pnpm generate',
};

export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => ({ artefacts: await generateAll() }));
}
