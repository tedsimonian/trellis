import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import { loadAuthShim, loadMigrations } from './migrations.js';
import { readSchemaFromMigrations, readSchemaShape, type SchemaShape } from './schema.js';

/**
 * The catch-up this file is about.
 *
 * Hand written rather than generated, and numbered with five digits so it lands
 * between `0032` and `0033`. See its own header for why.
 */
const CATCH_UP = '00325_types_added_to_0001_after_it_was_applied.sql';

/**
 * The eight Postgres types the development project had never received.
 *
 * Established by asking both hosted projects what their `0001_enums.sql`
 * recorded running, on 22 August 2026. See `docs/hosted-schema-drift.md`.
 */
const CAUGHT_UP_TYPES = [
  'late_sowing_habit',
  'leaf_tone',
  'notification_channel',
  'plant_archetype',
  'readiness_mark',
  'space_purpose',
  'supply_kind',
  'weekly_time_budget',
];

/**
 * What `plant_archetype` held before 14 August 2026.
 *
 * The two labels this catch-up places are `tuber` and `tree`. A project that
 * already holds the type without them is the case an `ADD VALUE` has to serve,
 * and it is the only one of the eight where anything is added rather than
 * created whole.
 */
const NINE_LABEL_ARCHETYPE = `
  create type plant_archetype as enum (
    'rosette', 'root', 'fruiting', 'vine', 'herb', 'allium', 'brassica', 'flower', 'micro'
  );
`;

/**
 * Reads the catch-up migration off disk.
 *
 * @returns The SQL in it.
 * @throws {Error} When the file is not there under the name above.
 */
async function readCatchUp(): Promise<string> {
  const migration = (await loadMigrations()).find((entry) => entry.name === CATCH_UP);
  if (migration === undefined) throw new Error(`supabase/migrations holds no ${CATCH_UP}.`);
  return migration.sql;
}

/**
 * The facts a database states about the eight types this catch-up covers.
 *
 * @param shape - What a database states.
 * @returns Its labels and their order, for those types alone.
 */
function archetypeFacts(shape: SchemaShape): readonly string[] {
  return shape
    .filter((answer) => answer.aspect === 'enum label' || answer.aspect === 'enum label order')
    .flatMap((answer) => answer.facts)
    .filter((fact) => CAUGHT_UP_TYPES.some((name) => fact.startsWith(`enum ${name} `)))
    .toSorted();
}

/**
 * Runs some SQL against a fresh in-process PostgreSQL and reads what it states.
 *
 * @param statements - The SQL to apply, in order.
 * @returns Its labels and their order, for the eight types.
 */
async function factsAfter(statements: readonly string[]): Promise<readonly string[]> {
  const database = new PGlite();
  try {
    for (const sql of statements) await database.exec(sql);
    return archetypeFacts(await readSchemaShape(async (sql) => (await database.query(sql)).rows));
  } finally {
    await database.close();
  }
}

describe('the catch-up for the types added to 0001 after it was applied', () => {
  it('leaves a database holding exactly what the migrations state, and in the same order', async () => {
    const wanted = archetypeFacts(await readSchemaFromMigrations());
    expect(wanted.length).toBeGreaterThan(0);
    expect(await factsAfter([await readCatchUp()])).toEqual(wanted);
  });

  it('places the two labels a hand repair appended, on a database that already holds the type', async () => {
    // This is the development project's own state: `plant_archetype` was
    // created by an older `0001_enums.sql`, so the type is there and the two
    // labels 14 August 2026 added to it are not.
    const wanted = archetypeFacts(await readSchemaFromMigrations());
    expect(await factsAfter([NINE_LABEL_ARCHETYPE, await readCatchUp()])).toEqual(wanted);
  });

  it('runs inside one transaction, which is what a migration is applied in', async () => {
    const wanted = archetypeFacts(await readSchemaFromMigrations());
    const catchUp = await readCatchUp();
    expect(await factsAfter([NINE_LABEL_ARCHETYPE, `begin;\n${catchUp}\ncommit;`])).toEqual(wanted);
  });

  it('does nothing the second time, so a project that has it can be given it again', async () => {
    const catchUp = await readCatchUp();
    expect(await factsAfter([catchUp, catchUp])).toEqual(
      archetypeFacts(await readSchemaFromMigrations()),
    );
  });

  it('changes nothing at all on a database built from every migration', async () => {
    const before = await readSchemaFromMigrations();
    const database = new PGlite();
    try {
      // The same test-only `auth.uid()` shim `pnpm db:verify` puts in front of
      // the migrations, because `current_profile_id()` will not compile without one.
      await database.exec(await loadAuthShim());
      for (const migration of await loadMigrations()) await database.exec(migration.sql);
      await database.exec(await readCatchUp());
      const after = await readSchemaShape(async (sql) => (await database.query(sql)).rows);
      expect(archetypeFacts(after)).toEqual(archetypeFacts(before));
    } finally {
      await database.close();
    }
  });
});
