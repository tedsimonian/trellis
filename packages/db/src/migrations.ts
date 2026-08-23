import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { AUTH_SHIM_PATH, MIGRATIONS_DIR } from '@trellis/config';

/** One migration file, in application order. */
export interface Migration {
  readonly name: string;
  readonly sql: string;
}

/**
 * The leading digits of a migration filename, which is the version a project records.
 *
 * Not this repository's own convention: it is what the Supabase CLI reads out of
 * a filename and writes into `supabase_migrations.schema_migrations`.
 */
const VERSION_PATTERN = /^(\d+)_/;

/** What a comparator answers for a pair that is already in order. */
const IN_ORDER = -1;

/** What a comparator answers for a pair that has to swap. */
const OUT_OF_ORDER = 1;

/**
 * Orders two migration filenames the way the Supabase CLI orders them.
 *
 * By version rather than by filename, and the difference is not academic. A
 * five digit version has to exist wherever a catch-up must land between two
 * migrations that are already applied somewhere, and `00325_x.sql` sorts
 * **before** `0032_y.sql` as a filename, because `_` is above every digit in
 * the character set, while `0032` sorts before `00325` as a version, because a
 * string that is a prefix of another is below it. Postgres orders the ledger by
 * version and the Supabase CLI orders the directory the same way, which was
 * measured against `eqexvbkgkutxjahrywve` on 22 August 2026: it listed 0032,
 * then 00325, then 0033. Reading the directory in filename order instead would
 * apply a catch-up before the migration it is meant to follow, and would report
 * this repository's own migrations in an order the ledger disagrees with.
 *
 * @param left - One filename.
 * @param right - Another.
 * @returns Which of the two applies first.
 */
export function byMigrationOrder(left: string, right: string): number {
  const leftVersion = VERSION_PATTERN.exec(left)?.[1] ?? left;
  const rightVersion = VERSION_PATTERN.exec(right)?.[1] ?? right;
  if (leftVersion !== rightVersion) return leftVersion < rightVersion ? IN_ORDER : OUT_OF_ORDER;
  return left < right ? IN_ORDER : OUT_OF_ORDER;
}

/**
 * Reads every migration in the order a hosted project applies them.
 *
 * That order is the version each filename opens with, which is why the files
 * are numbered. Nothing infers dependencies: a migration that needs an earlier
 * one simply sorts after it.
 *
 * @returns Every migration, in the order it must be applied.
 */
export async function loadMigrations(): Promise<readonly Migration[]> {
  const entries = await readdir(MIGRATIONS_DIR);
  const files = entries.filter((entry) => entry.endsWith('.sql')).sort(byMigrationOrder);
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
