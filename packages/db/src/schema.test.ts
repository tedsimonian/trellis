import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

import { loadAuthShim, loadMigrations } from './migrations.js';
import {
  compareSchemas,
  isBehindTheSchema,
  readSchemaFromMigrations,
  readSchemaShape,
  SCHEMA_QUESTIONS,
  type SchemaGap,
  type SchemaShape,
} from './schema.js';

/**
 * Reads a database's shape.
 *
 * @param database - The database to ask.
 * @returns Every fact it states about this repository's schema.
 */
async function shapeOf(database: PGlite): Promise<SchemaShape> {
  return readSchemaShape(async (sql) => (await database.query(sql)).rows);
}

/**
 * The shape of a fresh database with one statement run against it.
 *
 * @param sql - What to put in it. Nothing, for a database that holds nothing.
 * @returns Every fact it states about this repository's schema.
 */
async function shapeAfter(sql?: string): Promise<SchemaShape> {
  const database = new PGlite();
  try {
    if (sql !== undefined) await database.exec(sql);
    return await shapeOf(database);
  } finally {
    await database.close();
  }
}

/**
 * The one migration that tells `task_view` to read its table as whoever queried
 * it, named once so the test below reads as the state it is standing in for.
 */
const VIEW_RIGHTS_MIGRATION = '0048_a_view_obeys_the_policies_under_it.sql';

/**
 * The shape of a database holding every migration but one.
 *
 * Which is not a hypothetical: the hosted development project holds a `0047`
 * this repository does not, so `pnpm db:migrate` refuses it and the project
 * still runs `task_view` with owner rights. A database built from the
 * migrations with that one left out is that project's schema, in the one
 * respect this asks about.
 *
 * @param withheld - The migration filename to leave out.
 * @returns Every fact the rest of them state about this repository's schema.
 */
async function shapeWithout(withheld: string): Promise<SchemaShape> {
  const database = new PGlite();
  try {
    await database.exec(await loadAuthShim());
    for (const migration of await loadMigrations())
      if (migration.name !== withheld) await database.exec(migration.sql);
    return await shapeOf(database);
  } finally {
    await database.close();
  }
}

/**
 * Facts of one kind, out of a shape.
 *
 * @param shape - What a database states.
 * @param aspect - Which kind of fact to read.
 * @returns Those facts, or none.
 */
function factsOf(shape: SchemaShape, aspect: string): readonly string[] {
  return shape.find((answer) => answer.aspect === aspect)?.facts ?? [];
}

/**
 * Facts of one kind, out of what a comparison found missing.
 *
 * @param gaps - What one side lacks.
 * @param aspect - Which kind of fact to read.
 * @returns Those facts, or none.
 */
function factsOfGap(gaps: readonly SchemaGap[], aspect: string): readonly string[] {
  return gaps.find((gap) => gap.aspect === aspect)?.lacking ?? [];
}

describe('SCHEMA_QUESTIONS', () => {
  it('names each aspect once, so a comparison cannot look one up and get the other', () => {
    const aspects = SCHEMA_QUESTIONS.map((question) => question.aspect);
    expect(new Set(aspects).size).toBe(aspects.length);
  });
});

describe('readSchemaFromMigrations', () => {
  it('states the schema the migrations produce, and agrees with itself', async () => {
    const stated = await readSchemaFromMigrations();
    expect(factsOf(stated, 'enum label')).toContain(
      'enum late_sowing_habit holds counted_back_from_frost',
    );
    expect(
      factsOf(stated, 'function').some(
        (fact) => fact.startsWith('function set_task_status(') && fact.includes('security definer'),
      ),
    ).toBe(true);
    const comparison = compareSchemas(stated, stated);
    expect(comparison.behind).toEqual([]);
    expect(comparison.different).toEqual([]);
    expect(comparison.statedCount).toBeGreaterThan(0);
    expect(isBehindTheSchema(comparison)).toBe(false);
  });
});

describe('compareSchemas', () => {
  it('reports what a database lacks, which is the drift two agreeing ledgers hide', async () => {
    const stated = await readSchemaFromMigrations();
    const database = new PGlite();
    try {
      // A database that has never had a migration applied lacks everything the
      // migrations state, which is the extreme of the same measurement.
      const comparison = compareSchemas(stated, await shapeOf(database));
      expect(isBehindTheSchema(comparison)).toBe(true);
      expect(factsOfGap(comparison.behind, 'enum label')).toContain(
        'enum late_sowing_habit holds counted_back_from_frost',
      );
    } finally {
      await database.close();
    }
  });

  it('says nothing about what a database holds in addition', async () => {
    const database = new PGlite();
    try {
      await database.exec("create type something_of_its_own as enum ('a')");
      const held = await shapeOf(database);
      // The empty repository schema against a database with one type of its own:
      // nothing is lacking, so nothing is reported. A hosted Supabase project
      // holds hundreds of platform grants this would otherwise shout about.
      const comparison = compareSchemas([], held);
      expect(comparison.behind).toEqual([]);
      expect(comparison.different).toEqual([]);
    } finally {
      await database.close();
    }
  });

  it('calls the order of a type held whole and held wrongly a difference no migration closes', async () => {
    // Every label is there and the order is not, which is the state a hand
    // repair leaves behind and which `ALTER TYPE ... ADD VALUE` cannot undo.
    const stated = await shapeAfter(
      "create type plant_archetype as enum ('vine', 'tuber', 'tree')",
    );
    const held = await shapeAfter("create type plant_archetype as enum ('vine', 'tree', 'tuber')");
    const comparison = compareSchemas(stated, held);
    expect(comparison.behind).toEqual([]);
    expect(factsOfGap(comparison.different, 'enum label order')).toEqual([
      'enum plant_archetype in order: vine, tuber, tree',
    ]);
    expect(isBehindTheSchema(comparison)).toBe(false);
  });

  it('calls the order of a type the project does not hold at all one a migration closes', async () => {
    // The state the development project was really in on 22 August 2026, and the
    // state every enum type the repository adds arrives in: the type is absent,
    // so its order is absent with it, and a `CREATE TYPE` states both at once.
    const stated = await shapeAfter(
      "create type late_sowing_habit as enum ('counted_back_from_frost', 'none')",
    );
    const comparison = compareSchemas(stated, await shapeAfter());
    expect(comparison.different).toEqual([]);
    expect(factsOfGap(comparison.behind, 'enum label order')).toEqual([
      'enum late_sowing_habit in order: counted_back_from_frost, none',
    ]);
    expect(factsOfGap(comparison.behind, 'enum label')).toEqual([
      'enum late_sowing_habit holds counted_back_from_frost',
      'enum late_sowing_habit holds none',
    ]);
    expect(isBehindTheSchema(comparison)).toBe(true);
  });

  it('names row level security a project switched on that the migrations never state', async () => {
    // The platform's own event trigger switches row level security on for every
    // table created in `public`, and the migrations state it for sixteen of the
    // thirty. Silence about the other fourteen is what left six reference
    // tables answering a signed-in gardener with nothing at all.
    const stated = await shapeAfter('create table crops (slug text primary key)');
    const held = await shapeAfter(
      'create table crops (slug text primary key); alter table crops enable row level security;',
    );
    const comparison = compareSchemas(stated, held);
    expect(comparison.behind).toEqual([]);
    expect(comparison.different).toEqual([]);
    expect(comparison.restricting).toEqual([
      { aspect: 'row level security', extra: ['row level security is on for crops'] },
    ]);
    expect(isBehindTheSchema(comparison)).toBe(false);
  });

  it('says nothing about an extra fact of any other kind, which is the standing rule', async () => {
    // Only the one question is asked both ways. Everything else a hosted project
    // holds in addition is the platform's business, which is what the rule above
    // this exception protects.
    const held = await shapeAfter("create type something_of_its_own as enum ('a')");
    expect(compareSchemas([], held).restricting).toEqual([]);
  });

  it('reports a project whose view still runs with the rights of its owner', async () => {
    // The fact `pnpm db:drift` gained on 1 September 2026, and the reason it is
    // a question of its own: a project can hold every view the migrations
    // create and still run each of them as its owner, which is the state
    // `task_view` was found in and the state row level security does not reach.
    // Holding the view and running it as its invoker are two different facts,
    // and only the second is the one that closes the leak.
    const stated = await readSchemaFromMigrations();
    expect(factsOf(stated, 'view rights')).toEqual(['view task_view runs with invoker rights']);

    const stillOwnerRights = await shapeWithout(VIEW_RIGHTS_MIGRATION);
    // The relation itself is there either way, so the question that says the
    // view exists cannot tell the two projects apart at all.
    expect(factsOf(stillOwnerRights, 'table, view and sequence')).toContain('view task_view');
    expect(factsOf(stillOwnerRights, 'view rights')).toEqual([]);

    const comparison = compareSchemas(stated, stillOwnerRights);
    expect(factsOfGap(comparison.behind, 'view rights')).toEqual([
      'view task_view runs with invoker rights',
    ]);
    expect(factsOfGap(comparison.behind, 'table, view and sequence')).toEqual([]);
    expect(isBehindTheSchema(comparison)).toBe(true);
  });

  it('says nothing about the view once the project has taken the migration', async () => {
    const stated = await readSchemaFromMigrations();
    const comparison = compareSchemas(stated, await readSchemaFromMigrations());
    expect(factsOfGap(comparison.behind, 'view rights')).toEqual([]);
    expect(isBehindTheSchema(comparison)).toBe(false);
  });

  it('says the same type is level again once the catch-up has created it', async () => {
    const stated = await shapeAfter(
      "create type late_sowing_habit as enum ('counted_back_from_frost', 'none')",
    );
    const caughtUp = await shapeAfter(
      "create type late_sowing_habit as enum ('counted_back_from_frost', 'none')",
    );
    const comparison = compareSchemas(stated, caughtUp);
    expect(comparison.behind).toEqual([]);
    expect(comparison.different).toEqual([]);
  });
});
