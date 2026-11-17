import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR, MIGRATION_ID_DIGITS, migrationNumberOf } from '@trellis/config';

const MIGRATION_VERSION_PATTERN = /^(\d+)_/;

const ENUMS_MIGRATION_FILE = '0001_enums.sql';

const COMMENTED_ENUM_TYPE = /((?:^--.*\n)+)CREATE TYPE (\w+) AS ENUM/gm;

function nextMigrationIdIn(files: readonly string[]): string {
  const numbers = files
    .map((file) => migrationNumberOf(file))
    .filter((number) => number !== undefined);
  return String(Math.max(0, ...numbers) + 1).padStart(MIGRATION_ID_DIGITS, '0');
}

export async function nextMigrationId(): Promise<string> {
  return nextMigrationIdIn(await readdir(MIGRATIONS_DIR));
}

function migrationVersion(file: string): number {
  const match = MIGRATION_VERSION_PATTERN.exec(file);
  return match?.[1] === undefined ? Number.POSITIVE_INFINITY : Number(match[1]);
}

function byVersionThenName(a: string, b: string): number {
  const first = migrationVersion(a);
  const second = migrationVersion(b);
  if (first === second) return a.localeCompare(b);
  return first < second ? -1 : 1;
}

export interface ReadMigration {
  readonly file: string;
  readonly sql: string;
}

export async function migrationsInVersionOrder(): Promise<readonly ReadMigration[]> {
  const files = (await readdir(MIGRATIONS_DIR))
    .filter((name) => name.endsWith('.sql'))
    .sort(byVersionThenName);
  const read: ReadMigration[] = [];
  for (const file of files) {
    read.push({ file, sql: await readFile(path.join(MIGRATIONS_DIR, file), 'utf8') });
  }
  return read;
}

/**
 * Reads the comment above each type in the applied `0001_enums.sql`, keyed by Postgres type. The
 * hosted database ran that file with those comments, so they are copied forward rather than
 * rewritten from today's enum summaries.
 */
export async function appliedEnumComments(): Promise<ReadonlyMap<string, string>> {
  const sql = await readFile(path.join(MIGRATIONS_DIR, ENUMS_MIGRATION_FILE), 'utf8');
  const comments = new Map<string, string>();
  for (const [, comment, type] of sql.matchAll(COMMENTED_ENUM_TYPE)) {
    if (comment !== undefined && type !== undefined) comments.set(type, comment.trimEnd());
  }
  return comments;
}
