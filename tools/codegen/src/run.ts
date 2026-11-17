import {
  runArtefactCommand,
  type ArtefactCommand,
  type GeneratedArtefact,
} from '@trellis/artefacts';
import { ENUM_SOURCE_DIR, FIRST_UNCOMMENTED_MIGRATION, MIGRATION_ID_DIGITS } from '@trellis/config';
import { APPROACHING_WINDOW_HOURS, NAME_MAX_CHARS } from '@trellis/domain';

import { declaredApproachingWindow } from './approaching-window.js';
import { loadEnumSources } from './enum-source.js';
import { generateAll } from './generate.js';
import { SHIPPED_ENUMS } from './generated/shipped-enums.js';
import { commentProblems } from './migration-comments.js';
import {
  appliedEnumComments,
  migrationsInVersionOrder,
  nextMigrationId,
  type ReadMigration,
} from './migrations.js';
import { declaredNameCeiling } from './name-ceiling.js';

const CATCH_UP_SUFFIX = '_enum_catchup.sql';

const APPROACHING_WINDOW_CONSTANT = 'APPROACHING_WINDOW_HOURS in packages/domain/src/constants.ts';

const NAME_CEILING_CONSTANT = 'NAME_MAX_CHARS in packages/domain/src/task.ts';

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

interface RepeatedConstant {
  readonly functionName: string;
  readonly constantName: string;
  readonly constantValue: number;
  readonly unit: string;
  readonly declared: { readonly migration: string; readonly value: number } | null;
  readonly absentConsequence: string;
}

function repeatedConstantAgrees(rule: RepeatedConstant): boolean {
  const { declared } = rule;
  if (declared !== null && declared.value === rule.constantValue) {
    console.log(
      `${rule.functionName}() in supabase/migrations/${declared.migration} matches ${rule.constantName}.`,
    );
    return true;
  }

  console.error(
    declared === null
      ? `\nNo migration declares ${rule.functionName}(), so ${rule.absentConsequence}.`
      : `\nsupabase/migrations/${declared.migration} declares ${rule.functionName}() as ${String(declared.value)} ${rule.unit}, and ${rule.constantName} is ${String(rule.constantValue)}.`,
  );
  console.error(
    `A migration is history, so add a new one redeclaring ${rule.functionName}() with the number the constant now holds.`,
  );
  return false;
}

function approachingWindowAgrees(migrations: readonly ReadMigration[]): boolean {
  const declared = declaredApproachingWindow(migrations);
  return repeatedConstantAgrees({
    functionName: 'trellis_approaching_window',
    constantName: APPROACHING_WINDOW_CONSTANT,
    constantValue: APPROACHING_WINDOW_HOURS,
    unit: 'hours',
    declared: declared === null ? null : { migration: declared.migration, value: declared.hours },
    absentConsequence: 'nothing holds the database to the approaching band',
  });
}

function nameCeilingAgrees(migrations: readonly ReadMigration[]): boolean {
  const declared = declaredNameCeiling(migrations);
  return repeatedConstantAgrees({
    functionName: 'trellis_name_ceiling',
    constantName: NAME_CEILING_CONSTANT,
    constantValue: NAME_MAX_CHARS,
    unit: 'characters',
    declared: declared === null ? null : { migration: declared.migration, value: declared.chars },
    absentConsequence: 'nothing holds the database to the name ceiling',
  });
}

function migrationsHoldNoComment(migrations: readonly ReadMigration[]): boolean {
  const problems = commentProblems(migrations);
  if (problems.length === 0) return true;
  const first = String(FIRST_UNCOMMENTED_MIGRATION).padStart(MIGRATION_ID_DIGITS, '0');
  console.error(`\nA migration from ${first} on holds a comment:\n`);
  console.error(problems.map((problem) => `  ${problem}`).join('\n'));
  console.error(
    '\nThe file name says what a migration changes. Delete the comment, and put the reason in the PR body.',
  );
  return false;
}

function migrationRulesAgree(migrations: readonly ReadMigration[]): boolean {
  const band = approachingWindowAgrees(migrations);
  const ceiling = nameCeilingAgrees(migrations);
  const uncommented = migrationsHoldNoComment(migrations);
  return band && ceiling && uncommented;
}

export async function run(argv: readonly string[]): Promise<number> {
  const code = await runArtefactCommand(argv, COMMAND, async () => {
    const sources = await loadEnumSources(ENUM_SOURCE_DIR);
    const artefacts = await generateAll(sources, {
      shipped: SHIPPED_ENUMS,
      nextMigrationId: await nextMigrationId(),
      appliedComments: await appliedEnumComments(),
    });
    return {
      artefacts,
      summary: `\n${String(sources.length)} enumerations, ${String(artefacts.length)} artefacts.${catchUpNote(artefacts)}`,
    };
  });
  if (code !== 0) return code;
  return migrationRulesAgree(await migrationsInVersionOrder()) ? 0 : 1;
}
