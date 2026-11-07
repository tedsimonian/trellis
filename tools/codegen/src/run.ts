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
import { headerProblems } from './migration-header.js';
import { migrationsInVersionOrder, nextMigrationId, type ReadMigration } from './migrations.js';
import { declaredNameCeiling } from './name-ceiling.js';

const CATCH_UP_SUFFIX = '_enum_catchup.sql';

const CONSTANT = 'APPROACHING_WINDOW_HOURS in packages/domain/src/constants.ts';

const CEILING_CONSTANT = 'NAME_MAX_CHARS in packages/domain/src/task.ts';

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

function approachingWindowAgrees(migrations: readonly ReadMigration[]): boolean {
  const declared = declaredApproachingWindow(migrations);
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

function nameCeilingAgrees(migrations: readonly ReadMigration[]): boolean {
  const declared = declaredNameCeiling(migrations);
  if (declared !== null && declared.chars === NAME_MAX_CHARS) {
    console.log(
      `trellis_name_ceiling() in supabase/migrations/${declared.migration} matches ${CEILING_CONSTANT}.`,
    );
    return true;
  }

  console.error(
    declared === null
      ? '\nNo migration declares trellis_name_ceiling(), so nothing holds the database to the name ceiling.'
      : `\nsupabase/migrations/${declared.migration} declares trellis_name_ceiling() as ${String(declared.chars)} characters, and ${CEILING_CONSTANT} is ${String(NAME_MAX_CHARS)}.`,
  );
  console.error(
    'A migration is history, so add a new one redeclaring trellis_name_ceiling() with the number the constant now holds.',
  );
  return false;
}

function headersAgree(migrations: readonly ReadMigration[]): boolean {
  const problems = headerProblems(migrations);
  if (problems.length === 0) return true;
  console.error('\nA migration after the newest applied one breaks the header rule:\n');
  console.error(problems.map((problem) => `  ${problem}`).join('\n'));
  console.error(
    '\nOpen with one comment line, then an optional "-- decisions/NNNN". Put the reasons in a decision record: packages/db/README.md.',
  );
  return false;
}

function migrationRulesAgree(migrations: readonly ReadMigration[]): boolean {
  const band = approachingWindowAgrees(migrations);
  const ceiling = nameCeilingAgrees(migrations);
  const headers = headersAgree(migrations);
  return band && ceiling && headers;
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
  return migrationRulesAgree(await migrationsInVersionOrder()) ? 0 : 1;
}
