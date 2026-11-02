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

const QUALIFIED_NAME = String.raw`(?:"?[a-z_][a-z0-9_]*"?\.)?"?([a-z_][a-z0-9_]*)"?`;

const CREATE_STATEMENT = new RegExp(
  String.raw`^\s*create(?:\s+or\s+replace)?\s+function\s+${QUALIFIED_NAME}\s*\(`,
  'gim',
);

const DROP_STATEMENT = /^\s*drop\s+function\s+(?:if\s+exists\s+)?([^;]*);/gim;

const DROPPED_FUNCTION = new RegExp(
  String.raw`^\s*${QUALIFIED_NAME}\s*(?:\(([\s\S]*)\))?\s*$`,
  'i',
);

const ARGUMENT_DEFAULT = /(?:\s+default\s|\s*=)[\s\S]*$/i;

const ARGUMENT_MODES = new Set(['in', 'out', 'inout', 'variadic']);

const OUT_MODE = 'out';

const OPEN_PAREN = '(';

const CLOSE_PAREN = ')';

const ARGUMENT_SEPARATOR = ',';

export interface MigrationFile {
  readonly name: string;
  readonly text: string;
}

export interface FunctionEntry {
  readonly name: string;
  readonly liveIn: string;
  readonly definitions: number;
}

type Statement =
  | {
      readonly drops: false;
      readonly name: string;
      readonly signature: string;
      readonly position: number;
    }
  | {
      readonly drops: true;
      readonly name: string;
      readonly signature: string | null;
      readonly position: number;
    };

interface Tally {
  readonly liveIn: Map<string, string>;
  definitions: number;
}

export function isMigrationFile(name: string): boolean {
  return name.endsWith(MIGRATION_EXTENSION);
}

function splitTopLevel(text: string): readonly string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = '';
  for (const character of text) {
    if (character === OPEN_PAREN) depth += 1;
    if (character === CLOSE_PAREN) depth -= 1;
    if (depth === 0 && character === ARGUMENT_SEPARATOR) {
      parts.push(part);
      part = '';
    } else {
      part += character;
    }
  }
  return [...parts, part];
}

function argumentsAt(text: string, start: number): string {
  let depth = 1;
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === OPEN_PAREN) depth += 1;
    if (text[index] === CLOSE_PAREN) depth -= 1;
    if (depth === 0) return text.slice(start, index);
  }
  return text.slice(start);
}

function signatureOf(argumentList: string, declaresNames: boolean): string {
  return splitTopLevel(argumentList)
    .flatMap((argument) => {
      const words = argument.replace(ARGUMENT_DEFAULT, '').trim().toLowerCase().split(/\s+/);
      const mode = ARGUMENT_MODES.has(words[0] ?? '') ? words.shift() : undefined;
      if (mode === OUT_MODE) return [];
      if (declaresNames) words.shift();
      const type = words.join(' ');
      return type === '' ? [] : [type];
    })
    .join(ARGUMENT_SEPARATOR);
}

function createsIn(text: string): readonly Statement[] {
  return [...text.matchAll(CREATE_STATEMENT)].map((match) => ({
    name: match[1] ?? '',
    signature: signatureOf(argumentsAt(text, match.index + match[0].length), true),
    drops: false as const,
    position: match.index,
  }));
}

function dropsIn(text: string): readonly Statement[] {
  return [...text.matchAll(DROP_STATEMENT)].flatMap((match) =>
    splitTopLevel(match[1] ?? '').flatMap((item) => {
      const dropped = DROPPED_FUNCTION.exec(item);
      if (dropped === null) return [];
      const argumentList = dropped[2];
      return [
        {
          name: dropped[1] ?? '',
          signature: argumentList === undefined ? null : signatureOf(argumentList, false),
          drops: true as const,
          position: match.index,
        },
      ];
    }),
  );
}

function statementsIn(file: MigrationFile): readonly Statement[] {
  const text = file.text.replace(LINE_COMMENT, '');
  return [...createsIn(text), ...dropsIn(text)].sort((a, b) => a.position - b.position);
}

function apply(tally: Tally, statement: Statement, file: string): void {
  if (!statement.drops) {
    tally.liveIn.set(statement.signature, file);
    tally.definitions += 1;
  } else if (statement.signature === null) {
    tally.liveIn.clear();
  } else {
    tally.liveIn.delete(statement.signature);
  }
}

export function readFunctions(files: readonly MigrationFile[]): readonly FunctionEntry[] {
  const tallies = new Map<string, Tally>();
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    for (const statement of statementsIn(file)) {
      const tally = tallies.get(statement.name) ?? { liveIn: new Map(), definitions: 0 };
      apply(tally, statement, file.name);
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
