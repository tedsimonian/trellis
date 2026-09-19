import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';

const NAME_CEILING_CONSTRAINTS: readonly string[] = [
  'containers_label_is_a_name',
  'garden_spaces_name_is_a_name',
];

const LEADING_DIGITS = /^\d*/;

function version(file: string): string {
  return LEADING_DIGITS.exec(file)?.[0] ?? '';
}

function eventsOf(constraint: string): RegExp {
  return new RegExp(
    `ADD\\s+CONSTRAINT\\s+${constraint}\\s+CHECK\\s*\\(\\s*char_length\\s*\\(\\s*\\w+\\s*\\)\\s*<=\\s*(\\d+)\\s*\\)` +
      `|DROP\\s+CONSTRAINT\\s+${constraint}\\b`,
    'g',
  );
}

interface ReadMigration {
  readonly file: string;
  readonly sql: string;
}

async function migrationsInVersionOrder(): Promise<readonly ReadMigration[]> {
  const files = (await readdir(MIGRATIONS_DIR))
    .filter((name) => name.endsWith('.sql'))
    .sort((a, b) => (version(a) < version(b) ? -1 : version(a) > version(b) ? 1 : 0));
  const read: ReadMigration[] = [];
  for (const file of files) {
    read.push({ file, sql: await readFile(path.join(MIGRATIONS_DIR, file), 'utf8') });
  }
  return read;
}

export interface DeclaredNameCeiling {
  readonly constraint: string;
  readonly migration: string | null;
  readonly chars: number | null;
}

function lastEvent(sql: string, events: RegExp): RegExpExecArray | null {
  let found: RegExpExecArray | null = null;
  for (const match of sql.matchAll(events)) found = match;
  return found;
}

function standingAfter(
  constraint: string,
  file: string,
  event: RegExpExecArray,
): DeclaredNameCeiling {
  if (event[1] === undefined) return { constraint, migration: null, chars: null };
  return { constraint, migration: file, chars: Number(event[1]) };
}

function lastDeclaration(
  migrations: readonly ReadMigration[],
  constraint: string,
): DeclaredNameCeiling {
  const events = eventsOf(constraint);
  let found: DeclaredNameCeiling = { constraint, migration: null, chars: null };
  for (const { file, sql } of migrations) {
    const event = lastEvent(sql, events);
    if (event !== null) found = standingAfter(constraint, file, event);
  }
  return found;
}

export async function declaredNameCeilings(): Promise<readonly DeclaredNameCeiling[]> {
  const migrations = await migrationsInVersionOrder();
  return NAME_CEILING_CONSTRAINTS.map((constraint) => lastDeclaration(migrations, constraint));
}
