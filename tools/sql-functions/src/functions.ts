import type { GeneratedArtefact } from '@trellis/artefacts';

const INDEX_PATH = 'supabase/FUNCTIONS.md';

const HEADER = `<!-- GENERATED FILE. DO NOT EDIT. -->
<!-- Source of truth: the SQL migrations in supabase/migrations. -->
<!-- Regenerate with: pnpm generate -->

# SQL functions

Every function the database holds, and the migration whose body is the live one. A function
is redefined by a later migration rather than edited, so the live body is in the last
migration that creates it. Dropped functions are left out. Migrations are read in file order.
`;

const MIGRATIONS_DIRECTORY = 'migrations';

const MIGRATION_EXTENSION = '.sql';

const LINE_COMMENT = /^\s*--.*$/gm;

const STATEMENT =
  /^\s*(create(?:\s+or\s+replace)?|drop)\s+function\s+(?:public\.)?([a-z_][a-z0-9_]*)\s*\(/gim;

const DROP_WORD = 'drop';

export interface MigrationFile {
  readonly name: string;
  readonly text: string;
}

export interface FunctionEntry {
  readonly name: string;
  readonly liveIn: string;
  readonly definitions: number;
}

interface Tally {
  liveIn: string | null;
  definitions: number;
}

export function isMigrationFile(name: string): boolean {
  return name.endsWith(MIGRATION_EXTENSION);
}

function statementsIn(file: MigrationFile): readonly { name: string; drops: boolean }[] {
  const text = file.text.replace(LINE_COMMENT, '');
  return [...text.matchAll(STATEMENT)].map((match) => ({
    name: match[2] ?? '',
    drops: (match[1] ?? '').toLowerCase() === DROP_WORD,
  }));
}

export function readFunctions(files: readonly MigrationFile[]): readonly FunctionEntry[] {
  const tallies = new Map<string, Tally>();
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    for (const statement of statementsIn(file)) {
      const tally = tallies.get(statement.name) ?? { liveIn: null, definitions: 0 };
      if (statement.drops) {
        tally.liveIn = null;
      } else {
        tally.liveIn = file.name;
        tally.definitions += 1;
      }
      tallies.set(statement.name, tally);
    }
  }
  return [...tallies]
    .flatMap(([name, tally]) =>
      tally.liveIn === null ? [] : [{ name, liveIn: tally.liveIn, definitions: tally.definitions }],
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function functionIndex(entries: readonly FunctionEntry[]): GeneratedArtefact {
  const rows = entries.map(
    (entry) =>
      `| \`${entry.name}\` | [${entry.liveIn}](${MIGRATIONS_DIRECTORY}/${entry.liveIn}) | ${String(entry.definitions)} |`,
  );
  const table = ['| Function | Live body | Definitions |', '| --- | --- | --- |', ...rows];
  return { path: INDEX_PATH, contents: `${HEADER}\n${table.join('\n')}\n` };
}
