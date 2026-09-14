import { readdir } from 'node:fs/promises';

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
