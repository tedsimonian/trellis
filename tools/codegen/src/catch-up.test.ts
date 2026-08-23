import { describe, expect, it } from 'vitest';

import { catchUpSql, planCatchUp, type ShippedEnums } from './catch-up.js';
import type { EnumSource } from './enum-source.js';
import { nextMigrationIdIn } from './migrations.js';

/** Enough prose to satisfy the schema, which is what a real summary carries. */
const SUMMARY = 'A vocabulary that exists only in this test, so it says nothing about the product.';

/**
 * One vocabulary, in the shape `loadEnumSources` produces.
 *
 * A synthetic catalogue is what these tests want: the claim under test is about
 * what the generator does when a vocabulary grows, and a two-value enum states
 * that as clearly as a forty-value one.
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

/** The one vocabulary these tests grow, as three labels and as the two it started at. */
const GROWN = vocabulary('reach_band', ['quiet', 'steady', 'loud']);
const SHIPPED: ShippedEnums = { reach_band: ['quiet', 'loud'] };

describe('a catalogue the ledger already holds', () => {
  it('owes a deployed database nothing', () => {
    const plan = planCatchUp([vocabulary('reach_band', ['quiet', 'loud'])], SHIPPED);

    expect(plan.steps).toStrictEqual([]);
    expect(plan.ledger).toStrictEqual(SHIPPED);
  });

  it('leaves the ledger holding exactly what the catalogue declares', () => {
    const plan = planCatchUp([GROWN], SHIPPED);

    expect(plan.ledger).toStrictEqual({ reach_band: ['quiet', 'steady', 'loud'] });
  });

  it('ignores a vocabulary that never reaches a column', () => {
    const engineOnly: EnumSource = {
      ...vocabulary('task_family', ['sow', 'water']),
      postgres_type: null,
    };

    const plan = planCatchUp([engineOnly], {});

    expect(plan.steps).toStrictEqual([]);
    expect(plan.ledger).toStrictEqual({});
  });
});

describe('a label the catalogue has gained', () => {
  it('is added where the catalogue puts it, so both databases sort it the same way', () => {
    const plan = planCatchUp([GROWN], SHIPPED);

    expect(plan.steps).toStrictEqual([
      {
        type: 'reach_band',
        summary: SUMMARY,
        create: null,
        additions: [{ value: 'steady', side: 'AFTER', neighbour: 'quiet' }],
      },
    ]);
  });

  it('anchors a leading label before the first one already shipped', () => {
    const plan = planCatchUp([vocabulary('reach_band', ['silent', 'quiet', 'loud'])], SHIPPED);

    expect(plan.steps[0]?.additions).toStrictEqual([
      { value: 'silent', side: 'BEFORE', neighbour: 'quiet' },
    ]);
  });

  it('anchors a run of leading labels on each other, so they land in catalogue order', () => {
    const plan = planCatchUp(
      [vocabulary('reach_band', ['off', 'silent', 'quiet', 'loud'])],
      SHIPPED,
    );

    expect(plan.steps[0]?.additions).toStrictEqual([
      { value: 'off', side: 'BEFORE', neighbour: 'quiet' },
      { value: 'silent', side: 'AFTER', neighbour: 'off' },
    ]);
  });

  it('is written as a statement that does nothing on a database that already has it', () => {
    const sql = catchUpSql(planCatchUp([GROWN], SHIPPED).steps);

    expect(sql).toContain("ALTER TYPE reach_band ADD VALUE IF NOT EXISTS 'steady' AFTER 'quiet';");
  });
});

describe('a type no migration has created yet', () => {
  it('is created behind a guard, so a database built from the current 0001 skips it', () => {
    const sql = catchUpSql(planCatchUp([vocabulary('sky_state', ['clear', 'grey'])], {}).steps);

    expect(sql).toContain("IF to_regtype('sky_state') IS NULL THEN");
    expect(sql).toContain('CREATE TYPE sky_state AS ENUM (');
    expect(sql).toContain("      'clear',");
  });
});

describe('a change no additive statement can express', () => {
  it('refuses a label that has shipped and left the catalogue, and names it', () => {
    expect(() => planCatchUp([vocabulary('reach_band', ['quiet', 'steady'])], SHIPPED)).toThrow(
      /reach_band: the catalogue no longer declares loud/,
    );
  });

  it('refuses a reorder of shipped labels, and states both orders', () => {
    expect(() => planCatchUp([vocabulary('reach_band', ['loud', 'quiet'])], SHIPPED)).toThrow(
      /reordered, from quiet, loud to loud, quiet/,
    );
  });

  it('refuses a Postgres type the catalogue has dropped or renamed, and names it', () => {
    expect(() => planCatchUp([], SHIPPED)).toThrow(
      /no longer declares the Postgres type reach_band/,
    );
  });

  it('writes no statement that could destroy a row, whatever the catalogue asks for', () => {
    const sql = catchUpSql(
      planCatchUp([GROWN, vocabulary('sky_state', ['clear', 'grey'])], SHIPPED).steps,
    );

    // The catch-up has to be doing real work for this to say anything, so the
    // statements it should have written are asserted alongside what it must not.
    expect(sql).toContain('ADD VALUE IF NOT EXISTS');
    expect(sql).toContain('CREATE TYPE sky_state AS ENUM (');
    for (const forbidden of ['DROP', 'RENAME', 'DELETE', 'UPDATE']) {
      expect(sql).not.toContain(forbidden);
    }
  });
});

describe('the number the catch-up migration takes', () => {
  it('is one past the highest already in the directory', () => {
    expect(nextMigrationIdIn(['0001_enums.sql', '0017_garden_creation.sql'])).toBe('0018');
  });

  it('ignores a file that is not a numbered migration', () => {
    expect(nextMigrationIdIn(['0003_crops.sql', 'README.md', '.keep'])).toBe('0004');
  });

  it('starts at one in a directory with no migrations in it', () => {
    expect(nextMigrationIdIn([])).toBe('0001');
  });

  it('passes over the one hand written migration numbered with five digits', () => {
    // `00325_types_added_to_0001_after_it_was_applied.sql` is a one-off that had
    // to land between two migrations already applied somewhere, and the
    // generated ones go on counting from the four digit files rather than
    // jumping to 326.
    expect(
      nextMigrationIdIn([
        '0032_what_the_shade_is_standing_until.sql',
        '00325_types_added_to_0001_after_it_was_applied.sql',
        '0034_a_week_can_be_changed.sql',
      ]),
    ).toBe('0035');
  });
});
