import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';

/** Supabase applies a migration in the version order of the digits its filename opens with. */
const MIGRATION_ID_DIGITS = 4;

const MIGRATION_ID_PATTERN = new RegExp(`^(\\d{${String(MIGRATION_ID_DIGITS)}})_`);

const MIGRATION_VERSION_PATTERN = /^(\d+)_/;

function migrationNumber(file: string): number | null {
  const match = MIGRATION_ID_PATTERN.exec(file);
  return match === null ? null : Number(match[1]);
}

function nextMigrationIdIn(files: readonly string[]): string {
  const numbers = files
    .map((file) => migrationNumber(file))
    .filter((number): number is number => number !== null);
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
