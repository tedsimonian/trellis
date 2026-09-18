import {
  runArtefactCommand,
  type ArtefactCommand,
  type GeneratedArtefact,
} from '@trellis/artefacts';
import { ENUM_SOURCE_DIR } from '@trellis/config';
import { APPROACHING_WINDOW_HOURS } from '@trellis/domain';

import { declaredApproachingWindow } from './approaching-window.js';
import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';
import { SHIPPED_ENUMS } from './generated/shipped-enums.js';
import { nextMigrationId } from './migrations.js';

const CATCH_UP_SUFFIX = '_enum_catchup.sql';

const CONSTANT = 'APPROACHING_WINDOW_HOURS in packages/domain/src/constants.ts';

const COMMAND: ArtefactCommand = {
  writeWord: 'generate',
  usage: 'usage: codegen <generate|check>',
  agrees: (count) => `${String(count)} generated enum artefacts match data/enums. No drift.`,
  stale: 'Generated enum artefacts are out of date or were edited by hand:',
  regenerate: 'pnpm generate',
};

function catchUpNote(artefacts: readonly GeneratedArtefact[]): string {
  const migration = artefacts.find((artefact) => artefact.path.endsWith(CATCH_UP_SUFFIX));
  if (migration === undefined) return '';
  return `\n${migration.path} is the catch-up step for a database that already applied 0001_enums.sql.`;
}

async function approachingWindowAgrees(): Promise<boolean> {
  const declared = await declaredApproachingWindow();
  if (declared !== null && declared.hours === APPROACHING_WINDOW_HOURS) {
    console.log(
      `trellis_approaching_window() in supabase/migrations/${declared.migration} matches ${CONSTANT}.`,
    );
    return true;
  }

  console.error(
    declared === null
      ? '\nNo migration declares trellis_approaching_window(), so nothing holds the database to the approaching band.'
      : `\nsupabase/migrations/${declared.migration} declares trellis_approaching_window() as ${String(declared.hours)} hours, and ${CONSTANT} is ${String(APPROACHING_WINDOW_HOURS)}.`,
  );
  console.error(
    'A migration is history, so add a new one redeclaring trellis_approaching_window() with the number the constant now holds.',
  );
  return false;
}

export async function run(argv: readonly string[]): Promise<number> {
  const code = await runArtefactCommand(argv, COMMAND, async () => {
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
  if (code !== 0) return code;
  return (await approachingWindowAgrees()) ? 0 : 1;
}
