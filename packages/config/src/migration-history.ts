/** Supabase applies a migration in the version order of the digits its filename opens with. */
export const MIGRATION_ID_DIGITS = 4;

const MIGRATION_NUMBER_PATTERN = new RegExp(`^(\\d{${String(MIGRATION_ID_DIGITS)}})_`);

export const NEWEST_APPLIED_MIGRATION = 92;

export const MIGRATIONS_PATH_PREFIX = 'supabase/migrations/';

export function migrationNumberOf(fileName: string): number | undefined {
  const digits = MIGRATION_NUMBER_PATTERN.exec(fileName)?.[1];
  return digits === undefined ? undefined : Number(digits);
}

export function isNewMigrationFile(fileName: string): boolean {
  const number = migrationNumberOf(fileName);
  return number !== undefined && number > NEWEST_APPLIED_MIGRATION;
}
