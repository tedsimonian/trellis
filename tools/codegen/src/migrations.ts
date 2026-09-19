import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import { MIGRATIONS_DIR } from '@trellis/config';

/** Supabase applies a migration in the version order of the digits its filename opens with. */
const MIGRATION_ID_DIGITS = 4;

const MIGRATION_ID_PATTERN = new RegExp(`^(\\d{${String(MIGRATION_ID_DIGITS)}})_`);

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

export interface ReadMigration {
  readonly file: string;
  readonly sql: string;
}

const LEADING_DIGITS = /^\d+/;

function version(file: string): number {
  return Number(LEADING_DIGITS.exec(file)?.[0] ?? 0);
}

function byVersion(a: string, b: string): number {
  return version(a) - version(b);
}

export async function migrationsInVersionOrder(): Promise<readonly ReadMigration[]> {
  const files = (await readdir(MIGRATIONS_DIR))
    .filter((name) => name.endsWith('.sql'))
    .sort(byVersion);
  const read: ReadMigration[] = [];
  for (const file of files) {
    read.push({ file, sql: await readFile(path.join(MIGRATIONS_DIR, file), 'utf8') });
  }
  return read;
}
