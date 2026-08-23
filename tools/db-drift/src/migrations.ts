import { byMigrationOrder, loadMigrations } from '@trellis/db';

/**
 * What a migration filename has to look like.
 *
 * A run of digits, an underscore, a name, and `.sql`. The leading digits are
 * the version, and that is not this command's own convention: it is what the
 * Supabase CLI records in `supabase_migrations.schema_migrations` and hands
 * back when a project is asked what it has applied, so reading the version any
 * other way would compare two different things.
 */
const MIGRATION_FILE_PATTERN = /^(\d+)_.+\.sql$/;

/** One migration file in `supabase/migrations`. */
export interface RepositoryMigration {
  /** The leading digits, which is what the hosted project stores. */
  readonly version: string;
  /** The whole filename, which is what a person applying it works with. */
  readonly file: string;
}

/** One migration file, with the SQL it holds now. */
export interface MigrationSource extends RepositoryMigration {
  /** The file as it stands, which is what a project's own record of it is compared against. */
  readonly sql: string;
}

/**
 * Turns one filename into a migration, or answers that it is not one.
 *
 * @param file - A filename from the migrations directory.
 * @returns The migration, or null when the name does not carry a version.
 */
export function migrationFromFile(file: string): RepositoryMigration | null {
  const version = MIGRATION_FILE_PATTERN.exec(file)?.[1];
  return version === undefined ? null : { version, file };
}

/**
 * Reads every migration in a directory listing, in the order they apply.
 *
 * A `.sql` file whose name carries no version stops the run rather than being
 * passed over. The hosted project would have no version to record for it, so it
 * would be invisible to this comparison, and a migration this command cannot
 * see is exactly the failure it exists to catch.
 *
 * @param files - The directory listing.
 * @returns Every migration, sorted by version, which is the order they apply in
 *   and the order a hosted project's own ledger is in.
 * @throws {Error} When a `.sql` file carries no version.
 */
export function migrationsFromListing(files: readonly string[]): readonly RepositoryMigration[] {
  const sql = files.filter((file) => file.endsWith('.sql')).toSorted(byMigrationOrder);
  const unversioned = sql.filter((file) => migrationFromFile(file) === null);
  if (unversioned.length > 0) {
    throw new Error(
      `supabase/migrations holds a file with no version in its name: ${unversioned.join(', ')}. A migration is numbered digits, an underscore and a name, and a hosted project records those digits as the version it applied.`,
    );
  }
  return sql.flatMap((file) => migrationFromFile(file) ?? []);
}

/**
 * Reads the repository's own migrations off disk, with the SQL in them.
 *
 * Read through `@trellis/db`, which already reads this directory in version
 * order to apply it to an in-process PostgreSQL. Two readers of one directory
 * would be two chances to disagree about what a migration is, and this command
 * exists to end exactly that kind of disagreement.
 *
 * @returns Every migration, in the order they apply.
 * @throws {Error} When the directory cannot be read, or a name carries no version.
 */
export async function readRepositoryMigrations(): Promise<readonly MigrationSource[]> {
  const files = await loadMigrations();
  const sql = new Map(files.map((migration) => [migration.name, migration.sql]));
  return migrationsFromListing(files.map((migration) => migration.name)).map((migration) => ({
    ...migration,
    sql: sql.get(migration.file) ?? '',
  }));
}
