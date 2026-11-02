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
  /^\s*(create(?:\s+or\s+replace)?|drop)\s+function\s+(?:if\s+exists\s+)?(?:"?[a-z_][a-z0-9_]*"?\.)?"?([a-z_][a-z0-9_]*)"?\s*\(/gim;

const OPEN_PAREN = '(';

const CLOSE_PAREN = ')';

const ARGUMENT_SEPARATOR = ',';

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

interface Statement {
  readonly name: string;
  readonly arity: number;
  readonly drops: boolean;
}

interface Tally {
  readonly liveIn: Map<number, string>;
  definitions: number;
}

export function isMigrationFile(name: string): boolean {
  return name.endsWith(MIGRATION_EXTENSION);
}

function arityAt(text: string, start: number): number {
  let depth = 1;
  let separators = 0;
  let empty = true;
  for (const character of text.slice(start)) {
    if (character === OPEN_PAREN) depth += 1;
    if (character === CLOSE_PAREN) depth -= 1;
    if (depth === 0) break;
    if (depth === 1 && character === ARGUMENT_SEPARATOR) separators += 1;
    if (character.trim() !== '') empty = false;
  }
  return empty ? 0 : separators + 1;
}

function statementsIn(file: MigrationFile): readonly Statement[] {
  const text = file.text.replace(LINE_COMMENT, '');
  return [...text.matchAll(STATEMENT)].map((match) => ({
    name: match[2] ?? '',
    arity: arityAt(text, match.index + match[0].length),
    drops: (match[1] ?? '').toLowerCase() === DROP_WORD,
  }));
}

export function readFunctions(files: readonly MigrationFile[]): readonly FunctionEntry[] {
  const tallies = new Map<string, Tally>();
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    for (const statement of statementsIn(file)) {
      const tally = tallies.get(statement.name) ?? { liveIn: new Map(), definitions: 0 };
      if (statement.drops) {
        tally.liveIn.delete(statement.arity);
      } else {
        tally.liveIn.set(statement.arity, file.name);
        tally.definitions += 1;
      }
      tallies.set(statement.name, tally);
    }
  }
  return [...tallies]
    .flatMap(([name, tally]) =>
      [...tally.liveIn.values()].map((liveIn) => ({
        name,
        liveIn,
        definitions: tally.definitions,
      })),
    )
    .sort((a, b) => a.name.localeCompare(b.name) || a.liveIn.localeCompare(b.liveIn));
}

export function functionIndex(entries: readonly FunctionEntry[]): GeneratedArtefact {
  const rows = entries.map(
    (entry) =>
      `| \`${entry.name}\` | [${entry.liveIn}](${MIGRATIONS_DIRECTORY}/${entry.liveIn}) | ${String(entry.definitions)} |`,
  );
  const table = ['| Function | Live body | Definitions |', '| --- | --- | --- |', ...rows];
  return { path: INDEX_PATH, contents: `${HEADER}\n${table.join('\n')}\n` };
}
