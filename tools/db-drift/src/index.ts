/**
 * What asking a hosted Supabase project where it stands is made of.
 *
 * `pnpm db:drift` is the reader and `pnpm db:migrate` is the writer, and they
 * are two commands rather than one because reporting and repairing are
 * different acts. They ask the same question of the same two projects, though,
 * so everything that answers it lives here: which project an environment file
 * names, how a call reaches it, and what the repository holds to compare
 * against. A second copy of any of it would be a second chance to point the
 * wrong command at the wrong database.
 */

export { compareMigrations, hasDrifted, type DriftVerdict } from './drift.js';
export {
  migrationFromFile,
  migrationsFromListing,
  readRepositoryMigrations,
  type RepositoryMigration,
} from './migrations.js';
export { formatVerdict, type EnvironmentResult } from './report.js';
export { refuseInContinuousIntegration } from './run.js';
export {
  callSupabase,
  listAppliedVersions,
  parseMigrationList,
  readAppliedVersions,
  redact,
  withLinkedProject,
  type CallResult,
} from './supabase-cli.js';
export { readDriftTarget, type DriftTarget } from './target.js';
