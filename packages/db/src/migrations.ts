import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { AUTH_SHIM_PATH, MIGRATIONS_DIR } from '@trellis/config';

/** One migration file, in application order. */
export interface Migration {
  readonly name: string;
  readonly sql: string;
}

/**
 * Reads every migration in filename order.
 *
 * Filename order is application order, which is why the files are numbered.
 * Nothing infers dependencies: a migration that needs an earlier one simply
 * sorts after it.
 *
 * @returns Every migration, in the order it must be applied.
 */
export async function loadMigrations(): Promise<readonly Migration[]> {
  const entries = await readdir(MIGRATIONS_DIR);
  const files = entries.filter((entry) => entry.endsWith('.sql')).sort();
  return Promise.all(
    files.map(async (name) => ({
      name,
      sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8'),
    })),
  );
}

/**
 * Reads the test-only `auth.uid()` shim.
 *
 * @returns The shim SQL.
 */
export async function loadAuthShim(): Promise<string> {
  return readFile(AUTH_SHIM_PATH, 'utf8');
}
