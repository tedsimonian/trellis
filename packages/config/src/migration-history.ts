export const MIGRATION_ID_DIGITS = 4;

const MIGRATION_NUMBER_PATTERN = new RegExp(`^(\\d{${String(MIGRATION_ID_DIGITS)}})_`);

export const FIRST_UNCOMMENTED_MIGRATION = 107;

export const MIGRATIONS_PATH_PREFIX = 'supabase/migrations/';

export function migrationNumberOf(fileName: string): number | undefined {
  const digits = MIGRATION_NUMBER_PATTERN.exec(fileName)?.[1];
  return digits === undefined ? undefined : Number(digits);
}

/** Says whether a migration is new enough to hold no comment. Every migration before it keeps the header it was applied with. */
export function isUncommentedMigrationFile(fileName: string): boolean {
  const number = migrationNumberOf(fileName);
  return number !== undefined && number >= FIRST_UNCOMMENTED_MIGRATION;
}
