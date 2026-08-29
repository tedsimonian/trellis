import { runArtefactCommand, type ArtefactCommand } from '@trellis/artefacts';

import { explainDrift } from './drift-report.js';
import { artefactFor, measureQuotedArms } from './generate.js';

/**
 * What this generator calls things. The behaviour is `runArtefactCommand`.
 *
 * Every input the arms plan against is committed: the space fixtures, the crop
 * records, the climate cells and the weather recordings, and every decision the
 * scripted gardener makes comes off a seed the arm states. So a file that no
 * longer matches means the engine moved, and the sentences quoting these
 * figures are stale until somebody says otherwise.
 */
const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: simulator-figures <generate|check>',
  agrees: () => 'Every quoted simulator figure still reads as the repository states it. No drift.',
  stale: 'A season-simulator figure this repository quotes has moved:',
  regenerate: 'pnpm figures:generate',
};

/**
 * Runs the simulator-figures command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => {
    const runs = await measureQuotedArms();
    const quoted = runs.reduce((count, entry) => count + entry.figures.length, 0);
    return {
      artefacts: [artefactFor(runs)],
      summary: `\n${String(runs.length)} runs, ${String(quoted)} quoted figures.`,
      explain: async () => explainDrift(runs),
    };
  });
}
