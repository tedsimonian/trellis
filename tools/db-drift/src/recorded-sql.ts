import { z } from 'zod';

import { sqlStatementsIn } from './sql-statements.js';

import type { AskHosted } from './hosted-sql.js';
import type { MigrationSource } from './migrations.js';

/**
 * What a hosted project records about the migrations it has run.
 *
 * `supabase_migrations.schema_migrations` carries the statements alongside the
 * version, and it always has. Until this check nothing read that column, so the
 * one record of what a project actually ran sat there while the drift it proves
 * went unreported for eight days.
 */
const RECORDED = `
  select version, coalesce(statements, array[]::text[]) as statements
  from supabase_migrations.schema_migrations
  order by version
`;

/** What the ledger says, once. */
const recordedSchema = z.array(z.object({ version: z.string(), statements: z.array(z.string()) }));

/** One migration as a hosted project recorded running it. */
export interface RecordedMigration {
  readonly version: string;
  readonly statements: readonly string[];
}

/** One applied migration whose file is no longer the SQL the project ran. */
export interface RewrittenMigration {
  readonly file: string;
  /** Statements the file holds now that the project never ran. */
  readonly neverRan: readonly string[];
  /** Statements the project ran that the file no longer holds. */
  readonly noLongerInTheFile: readonly string[];
}

/**
 * Asks a hosted project what SQL it recorded running, migration by migration.
 *
 * @param ask - Runs one statement against the project.
 * @returns What it recorded, in version order.
 * @throws {Error} When the project refuses, or answers in a shape this does not know.
 */
export async function readRecordedSql(ask: AskHosted): Promise<readonly RecordedMigration[]> {
  return recordedSchema.parse(await ask(RECORDED));
}

/**
 * Whether one file and one recording are the same SQL.
 *
 * Both sides go through the same reading, which is what makes the comparison
 * mean anything: the CLI splits a file into statements and drops each trailing
 * semicolon before it stores them, so the file as written and the array as
 * stored are never the same string and always the same SQL.
 *
 * @param source - The migration file as it stands now.
 * @param recorded - What the project recorded running.
 * @returns The difference, or null when the two agree.
 */
export function compareOneRecording(
  source: MigrationSource,
  recorded: RecordedMigration,
): RewrittenMigration | null {
  const inTheFile = sqlStatementsIn(source.sql);
  const wasRun = sqlStatementsIn(
    recorded.statements.map((statement) => `${statement};`).join('\n'),
  );
  const ranSet = new Set(wasRun);
  const fileSet = new Set(inTheFile);
  const neverRan = inTheFile.filter((statement) => !ranSet.has(statement));
  const noLongerInTheFile = wasRun.filter((statement) => !fileSet.has(statement));
  if (neverRan.length === 0 && noLongerInTheFile.length === 0) return null;
  return { file: source.file, neverRan, noLongerInTheFile };
}

/**
 * Finds every applied migration whose file has been rewritten since it was applied.
 *
 * This is the whole class of drift the version numbers cannot show. A generated
 * migration is rewritten in place whenever what generates it grows, so a project
 * that recorded it as applied can never receive what was added afterwards, and
 * both ledgers go on agreeing about the version for ever.
 * `supabase/migrations/0001_enums.sql` is that file, and on 22 August 2026 the
 * development project had never run eight of its `CREATE TYPE` statements.
 *
 * @param sources - Every migration file, with the SQL it holds now.
 * @param recorded - What the project recorded running, in version order.
 * @returns One entry per applied migration whose file no longer matches, in version order.
 */
export function findRewrittenMigrations(
  sources: readonly MigrationSource[],
  recorded: readonly RecordedMigration[],
): readonly RewrittenMigration[] {
  const byVersion = new Map(sources.map((source) => [source.version, source]));
  return recorded.flatMap((entry) => {
    // A version the repository no longer holds is drift of its own and
    // `compareMigrations` already reports it under `unknown`. There is no file
    // to compare it against, so it is passed over here rather than counted twice.
    const source = byVersion.get(entry.version);
    if (source === undefined) return [];
    const difference = compareOneRecording(source, entry);
    return difference === null ? [] : [difference];
  });
}
