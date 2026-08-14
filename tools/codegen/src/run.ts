import {
  runArtefactCommand,
  type ArtefactCommand,
  type GeneratedArtefact,
} from '@trellis/artefacts';
import { ENUM_SOURCE_DIR } from '@trellis/config';

import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';
import { SHIPPED_ENUMS } from './generated/shipped-enums.js';
import { nextMigrationId } from './migrations.js';

/** How the catch-up migration this run may write is recognised. */
const CATCH_UP_SUFFIX = '_enum_catchup.sql';

/** What this generator calls things. The behaviour is `runArtefactCommand`. */
const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: codegen <generate|check>',
  agrees: (count) => `${String(count)} generated enum artefacts match data/enums. No drift.`,
  stale: 'Generated enum artefacts are out of date or were edited by hand:',
  regenerate: 'pnpm enums:generate',
};

/**
 * What to say about the catch-up step, which most runs do not write.
 *
 * @param artefacts - Everything this run produced.
 * @returns A line naming the migration, or nothing at all when the catalogue owed none.
 */
function catchUpNote(artefacts: readonly GeneratedArtefact[]): string {
  const migration = artefacts.find((artefact) => artefact.path.endsWith(CATCH_UP_SUFFIX));
  if (migration === undefined) return '';
  return `\n${migration.path} is the catch-up step for a database that already applied 0001_enums.sql.`;
}

/**
 * Runs the codegen command.
 *
 * @param argv - The process argument vector.
 * @returns The exit code.
 */
export async function run(argv: readonly string[]): Promise<number> {
  return runArtefactCommand(argv, COMMAND, async () => {
    const sources = await loadEnumSources(ENUM_SOURCE_DIR);
    const artefacts = await generateAll(sources, {
      shipped: SHIPPED_ENUMS,
      nextMigrationId: await nextMigrationId(),
    });
    return {
      artefacts,
      summary: `\n${String(sources.length)} enumerations, ${String(artefacts.length)} artefacts.${catchUpNote(artefacts)}`,
    };
  });
}
