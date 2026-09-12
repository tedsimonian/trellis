import { PGlite } from '@electric-sql/pglite';
import { ENUM_DEFINITIONS } from '@trellis/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { loadAuthShim, loadMigrations } from './migrations.js';

/**
 * What a vocabulary's summary is worth to a database, which is nothing at all.
 *
 * Every `data/enums/*.yaml` carries a paragraph of prose, and
 * `pnpm enums:generate` copies it verbatim into four artefacts, one of which is
 * `supabase/migrations/0001_enums.sql`. It reaches that file as `--` line
 * comments over the `CREATE TYPE` and as nothing else, and PostgreSQL stores no
 * `--` comment anywhere, so correcting a summary rewrites an already applied
 * migration while leaving every fact a database holds exactly as it was.
 *
 * That is the claim `docs/enum-extension.md` makes under "Correcting a summary,
 * which is not an extension", and it is why a stale summary is not repaired
 * with a `COMMENT ON TYPE`. A type comment is a schema fact a database would
 * then hold, and `packages/db/src/schema.ts` asks no question about comment
 * text, so `pnpm db:drift` could never compare one against the catalogue again:
 * adding one would put prose somewhere nothing checks it, which is the opposite
 * of the repair.
 *
 * Both halves are asked of a database built from every migration, because they
 * are one claim. The labels are what correcting a summary must leave untouched,
 * and the comments are what it must not start writing.
 */

/** What one `pg_enum` row says, as this file asks for it. */
interface LabelRow {
  readonly type_name: string;
  readonly label: string;
}

/** What one enum type says about its own comment. */
interface CommentRow {
  readonly type_name: string;
  readonly comment: string | null;
}

/** Every enum label in `public`, in the order PostgreSQL sorts the type's labels. */
const LABELS_HELD = `
  select t.typname as type_name, e.enumlabel as label
  from pg_type t
  join pg_enum e on e.enumtypid = t.oid
  join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = 'public'
  order by t.typname, e.enumsortorder
`;

/**
 * What each enum type in `public` carries as its own comment.
 *
 * `obj_description` is where a `COMMENT ON TYPE` lands, so a null in every row
 * is the database saying no summary has ever reached it.
 */
const COMMENTS_HELD = `
  select t.typname as type_name, obj_description(t.oid, 'pg_type') as comment
  from pg_type t
  join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = 'public' and t.typtype = 'e'
  order by t.typname
`;

/**
 * How long applying every migration to a fresh in-process database may take.
 *
 * The whole run is a few seconds on a laptop and `pnpm db:verify` does the same
 * work on every CI job, so this is a generous ceiling on a slower runner rather
 * than a measured figure to tune.
 */
const MIGRATION_RUN_BUDGET_MS = 120_000;

/**
 * The labels the catalogue declares, keyed by the Postgres type they reach it as.
 *
 * Derived from `ENUM_DEFINITIONS` rather than listed, so a vocabulary added to
 * `data/enums` is asked about here the moment it reaches a column.
 *
 * @returns Every Postgres enum the catalogue declares, with its labels in order.
 */
function labelsTheCatalogueDeclares(): ReadonlyMap<string, readonly string[]> {
  const byType = new Map<string, readonly string[]>();
  for (const definition of Object.values(ENUM_DEFINITIONS)) {
    if (definition.postgresType === null) continue;
    byType.set(
      definition.postgresType,
      definition.values.map((entry) => String(entry.value)),
    );
  }
  return byType;
}

/**
 * Folds the label rows into one list per type, in the order they came back.
 *
 * @param rows - Every label, already ordered by type and by sort order.
 * @returns The labels each type holds.
 */
function labelsByType(rows: readonly LabelRow[]): ReadonlyMap<string, readonly string[]> {
  const byType = new Map<string, string[]>();
  for (const row of rows) {
    const held = byType.get(row.type_name) ?? [];
    held.push(row.label);
    byType.set(row.type_name, held);
  }
  return byType;
}

describe('a database built from every migration', () => {
  let database: PGlite;
  let held: ReadonlyMap<string, readonly string[]>;
  let comments: readonly CommentRow[];

  beforeAll(async () => {
    database = new PGlite();
    await database.exec(await loadAuthShim());
    for (const migration of await loadMigrations()) {
      try {
        await database.exec(migration.sql);
      } catch (error) {
        throw new Error(
          `${migration.name}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    held = labelsByType((await database.query<LabelRow>(LABELS_HELD)).rows);
    comments = (await database.query<CommentRow>(COMMENTS_HELD)).rows;
  }, MIGRATION_RUN_BUDGET_MS);

  afterAll(async () => {
    await database.close();
  });

  it('holds exactly the labels the catalogue declares, in the order it declares them', () => {
    // One comparison over every vocabulary rather than a loop, so a run that
    // disagrees names each type that moved instead of stopping at the first.
    expect(Object.fromEntries(held)).toStrictEqual(
      Object.fromEntries(labelsTheCatalogueDeclares()),
    );
  });

  it('carries no comment on any enum type, so no summary has ever reached it', () => {
    // The two vocabularies corrected on 12 September 2026 are in here with the
    // rest: the correction rewrote `0001_enums.sql` and the database it builds
    // states not one word of either paragraph.
    expect(comments.filter((row) => row.comment !== null)).toStrictEqual([]);
  });

  it('is asked about every vocabulary that reaches a column', () => {
    // The guard on the two claims above: a comparison over an empty catalogue
    // would pass both while proving nothing.
    expect(comments.map((row) => row.type_name).toSorted()).toStrictEqual(
      [...labelsTheCatalogueDeclares().keys()].toSorted(),
    );
  });
});
