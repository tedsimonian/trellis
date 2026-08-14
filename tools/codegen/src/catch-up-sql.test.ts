import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import { catchUpSql, planCatchUp } from './catch-up.js';
import type { EnumSource } from './enum-source.js';
import { generateAll } from './generate.js';

/** Enough prose to satisfy the schema, which is what a real summary carries. */
const SUMMARY = 'A vocabulary that exists only in this test, so it says nothing about the product.';

/**
 * One vocabulary, in the shape `loadEnumSources` produces.
 *
 * @param name - The vocabulary name, which is also its Postgres type name.
 * @param values - The labels it declares, in order.
 * @returns The vocabulary.
 */
function vocabulary(name: string, values: readonly string[]): EnumSource {
  return {
    name,
    scope: 'database',
    value_type: 'string',
    postgres_type: name,
    ordered: true,
    summary: SUMMARY,
    values: values.map((value) => ({ value, rationale: `${value} is what this test calls it.` })),
    proposals: [],
  };
}

/** The catalogue as it stood when the deployed database applied 0001. */
const BEFORE = [vocabulary('reach_band', ['quiet', 'loud'])];

/**
 * The catalogue now: one label added at the front, one in the middle, and a
 * whole vocabulary that did not exist. Those are the three shapes a growing
 * catalogue produces, and the third is the one that bit on 14 August 2026.
 */
const AFTER = [
  vocabulary('reach_band', ['off', 'quiet', 'steady', 'loud']),
  vocabulary('sky_state', ['clear', 'grey']),
];

/** Where the generated `CREATE TYPE` migration lands, which is the file this test replays. */
const BASELINE_PATH = 'supabase/migrations/0001_enums.sql';

/** A migration number no assertion depends on: this test reads content, not filenames. */
const NEXT_MIGRATION_ID = '0002';

/**
 * The `0001_enums.sql` a catalogue would generate.
 *
 * @param sources - The catalogue as it stood.
 * @returns The migration's SQL.
 */
async function baselineSql(sources: readonly EnumSource[]): Promise<string> {
  const artefacts = await generateAll(sources, { shipped: {}, nextMigrationId: NEXT_MIGRATION_ID });
  const baseline = artefacts.find((artefact) => artefact.path === BASELINE_PATH);
  if (baseline === undefined) throw new Error(`no ${BASELINE_PATH} artefact`);
  return baseline.contents;
}

/**
 * Every label of a type, in the order Postgres will sort it.
 *
 * @param db - The database to read.
 * @param type - The Postgres type name.
 * @returns The labels, in sort order.
 */
async function labelsOf(db: PGlite, type: string): Promise<readonly string[]> {
  const result = await db.query<{ label: string }>(
    `SELECT unnest(enum_range(NULL::${type}))::text AS label`,
  );
  return result.rows.map((row) => row.label);
}

/** The catch-up the grown catalogue owes a database that applied the old 0001. */
const CATCH_UP = catchUpSql(planCatchUp(AFTER, planCatchUp(BEFORE, {}).ledger).steps);

describe('the catch-up migration, against a real PostgreSQL', () => {
  it('gives a database that applied the old 0001 the labels it never received', async () => {
    const db = new PGlite();
    await db.exec(await baselineSql(BEFORE));

    await db.exec(CATCH_UP);

    expect(await labelsOf(db, 'reach_band')).toStrictEqual(['off', 'quiet', 'steady', 'loud']);
  });

  it('creates the type that entered the catalogue after that database applied 0001', async () => {
    const db = new PGlite();
    await db.exec(await baselineSql(BEFORE));

    await db.exec(CATCH_UP);

    expect(await labelsOf(db, 'sky_state')).toStrictEqual(['clear', 'grey']);
  });

  it('does nothing to a database built from the current 0001, which is what db:verify replays', async () => {
    const db = new PGlite();
    await db.exec(await baselineSql(AFTER));

    await db.exec(CATCH_UP);

    expect(await labelsOf(db, 'reach_band')).toStrictEqual(['off', 'quiet', 'steady', 'loud']);
    expect(await labelsOf(db, 'sky_state')).toStrictEqual(['clear', 'grey']);
  });

  it('leaves both databases holding the same labels in the same order', async () => {
    const upgraded = new PGlite();
    await upgraded.exec(await baselineSql(BEFORE));
    await upgraded.exec(CATCH_UP);
    const fresh = new PGlite();
    await fresh.exec(await baselineSql(AFTER));

    expect(await labelsOf(upgraded, 'reach_band')).toStrictEqual(
      await labelsOf(fresh, 'reach_band'),
    );
  });

  it('can be applied twice, because a value that is already there is skipped', async () => {
    const db = new PGlite();
    await db.exec(await baselineSql(BEFORE));
    await db.exec(CATCH_UP);

    await db.exec(CATCH_UP);

    expect(await labelsOf(db, 'reach_band')).toStrictEqual(['off', 'quiet', 'steady', 'loud']);
  });
});
