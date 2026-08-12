import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';
import { ENUM_SOURCE_DIR } from '@trellis/config';

import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';

/** What this generator calls things. The behaviour is `runArtefactCommand`. */
const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: codegen <generate|check>',
  agrees: (count) => `${String(count)} generated enum artefacts match data/enums. No drift.`,
  stale: 'Generated enum artefacts are out of date or were edited by hand:',
  regenerate: 'pnpm enums:generate',
};

/**
 * Runs the codegen command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => {
    const sources = await loadEnumSources(ENUM_SOURCE_DIR);
    const artefacts = await generateAll(sources);
    return {
      artefacts,
      summary: `\n${String(sources.length)} enumerations, ${String(artefacts.length)} artefacts.`,
    };
  });
}
