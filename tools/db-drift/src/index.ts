/**
 * What asking a hosted Supabase project where it stands is made of.
 *
 * `pnpm db:drift` is the reader and `pnpm db:migrate` is the writer, and they
 * are two commands rather than one because reporting and repairing are
 * different acts. They ask the same question of the same two environment files,
 * though, so everything that answers it lives here: which project an
 * environment file names, how a call reaches it, and what the repository holds
 * to compare against. A second copy of any of it would be a second chance to
 * point the wrong command at the wrong database.
 *
 * Both files have named one project since 31 August 2026, so a sweep asks that
 * project the same question twice. The shape stays per file rather than per
 * project, so the day a second project exists again neither command has to be
 * rewritten.
 */

export { compareMigrations, hasDrifted, type DriftVerdict } from './drift.js';
export { readPoolerUrl, withHostedSql, type AskHosted } from './hosted-sql.js';
export {
  migrationFromFile,
  migrationsFromListing,
  readRepositoryMigrations,
  type MigrationSource,
  type RepositoryMigration,
} from './migrations.js';
export {
  compareOneRecording,
  findRewrittenMigrations,
  readRecordedSql,
  type RecordedMigration,
  type RewrittenMigration,
} from './recorded-sql.js';
export {
  formatVerdict,
  schemaIsBehind,
  type EnvironmentResult,
  type RewrittenAnswer,
  type SchemaAnswer,
} from './report.js';
export { refuseInContinuousIntegration } from './run.js';
export { sqlStatementsIn } from './sql-statements.js';
export {
  callSupabase,
  listAppliedVersions,
  parseMigrationList,
  redact,
  withLinkedProject,
  type CallResult,
} from './supabase-cli.js';
export { readDriftTarget, type DriftTarget } from './target.js';
