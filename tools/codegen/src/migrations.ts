import { readdir } from 'node:fs/promises';

import { MIGRATIONS_DIR } from '@trellis/config';

/**
 * How many digits a migration filename opens with.
 *
 * Read off `supabase/migrations`, where every file from `0001_enums.sql`
 * onwards is numbered this way. A migration is applied in version order, which
 * is the digits the filename opens with, so the width is what keeps the tenth
 * migration sorting after the ninth rather than before it.
 */
const MIGRATION_ID_DIGITS = 4;

/** The numbered prefix every migration filename opens with. */
const MIGRATION_ID_PATTERN = new RegExp(`^(\\d{${String(MIGRATION_ID_DIGITS)}})_`);

/** The number a migration filename opens with, or null when it opens with something else. */
function migrationNumber(file: string): number | null {
  const match = MIGRATION_ID_PATTERN.exec(file);
  return match === null ? null : Number(match[1]);
}

/**
 * The number the next migration file takes.
 *
 * One past the highest already there, which is the only answer that keeps a
 * newer migration above an older one in version order.
 *
 * The four digit pattern above passes over
 * `00325_types_added_to_0001_after_it_was_applied.sql`, which is deliberate and
 * is what that file's own header relies on: it is a one-off catch-up that had to
 * land between two migrations already applied somewhere, and the next generated
 * migration goes on counting from the four digit files.
 *
 * @param files - The filenames in the migrations directory, in any order.
 * @returns The number, zero padded to the width the directory uses.
 */
export function nextMigrationIdIn(files: readonly string[]): string {
  const numbers = files
    .map((file) => migrationNumber(file))
    .filter((number): number is number => number !== null);
  return String(Math.max(0, ...numbers) + 1).padStart(MIGRATION_ID_DIGITS, '0');
}

/**
 * The number the next migration file takes, read from the repository.
 *
 * @returns The number, zero padded to the width the directory uses.
 */
export async function nextMigrationId(): Promise<string> {
  return nextMigrationIdIn(await readdir(MIGRATIONS_DIR));
}
