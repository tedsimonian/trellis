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

  it('marks the order of an enum unrepairable, because no additive statement moves a label', () => {
    const order = SCHEMA_QUESTIONS.find((question) => question.aspect === 'enum label order');
    expect(order?.repairable).toBe(false);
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

  it('separates a difference no migration could close from one it could', () => {
    const stated: SchemaShape = [
      { aspect: 'enum label', facts: ['enum a holds one'] },
      { aspect: 'enum label order', facts: ['enum a in order: one, two'] },
    ];
    const held: SchemaShape = [
      { aspect: 'enum label', facts: [] },
      { aspect: 'enum label order', facts: ['enum a in order: two, one'] },
    ];
    const comparison = compareSchemas(stated, held);
    expect(comparison.behind).toEqual([{ aspect: 'enum label', lacking: ['enum a holds one'] }]);
    expect(comparison.different).toEqual([
      { aspect: 'enum label order', lacking: ['enum a in order: one, two'] },
    ]);
  });
});
