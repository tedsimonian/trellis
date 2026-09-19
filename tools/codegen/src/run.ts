import {
  runArtefactCommand,
  type ArtefactCommand,
  type GeneratedArtefact,
} from '@trellis/artefacts';
import { ENUM_SOURCE_DIR } from '@trellis/config';
import { APPROACHING_WINDOW_HOURS, NAME_MAX_CHARS } from '@trellis/domain';

import { declaredApproachingWindow } from './approaching-window.js';
import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';
import { SHIPPED_ENUMS } from './generated/shipped-enums.js';
import { nextMigrationId } from './migrations.js';
import { declaredNameCeilings, type DeclaredNameCeiling } from './name-ceiling.js';

const CATCH_UP_SUFFIX = '_enum_catchup.sql';

const CONSTANT = 'APPROACHING_WINDOW_HOURS in packages/domain/src/constants.ts';

const CEILING_CONSTANT = 'NAME_MAX_CHARS in packages/domain/src/constants.ts';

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

function ceilingDrift(one: DeclaredNameCeiling): string {
  if (one.migration === null) {
    return `\nNo migration in supabase/migrations declares ${one.constraint}, so nothing holds the database to ${CEILING_CONSTANT}.`;
  }
  return `\nsupabase/migrations/${one.migration} declares ${one.constraint} as ${String(one.chars)} characters, and ${CEILING_CONSTANT} is ${String(NAME_MAX_CHARS)}.`;
}

async function nameCeilingsAgree(): Promise<boolean> {
  const declared = await declaredNameCeilings();
  const adrift = declared.filter((one) => one.chars !== NAME_MAX_CHARS);
  for (const one of adrift) console.error(ceilingDrift(one));
  if (adrift.length > 0) {
    console.error(
      'A migration is history, so add a new one redeclaring the constraint with the number the constant now holds.',
    );
    return false;
  }
  console.log(
    `${String(declared.length)} name ceilings in supabase/migrations match ${CEILING_CONSTANT}.`,
  );
  return true;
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
  const band = await approachingWindowAgrees();
  const ceilings = await nameCeilingsAgree();
  return band && ceilings ? 0 : 1;
}
