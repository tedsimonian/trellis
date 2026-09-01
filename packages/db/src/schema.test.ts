import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it } from 'vitest';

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
