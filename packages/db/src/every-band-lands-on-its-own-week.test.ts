import { PGlite } from '@electric-sql/pglite';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  WEEKLY_TIME_BUDGET_VALUES,
  type TimeInvestment,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import { byMigrationOrder, loadAuthShim, loadMigrations } from './migrations.js';

/**
 * The migration that adds the three columns and moves every gardener onto them.
 *
 * Named rather than derived, because the whole of this file is the claim that
 * this one migration loses nobody's answer, and a file that worked out which
 * migration it was about could not say that about a particular one.
 */
const BACKFILL = '0053_how_much_time_a_gardener_will_give.sql';

/**
 * One row of `profiles`, in the four columns this file is about.
 *
 * The three Postgres enums are stated as the domain's own unions here, which is
 * the one place this file claims the two vocabularies are the same set of words;
 * `pnpm enums:check` is what holds that claim up, since both are generated from
 * `data/enums`.
 */
interface StoredInvestment {
  readonly weekly_time_budget: WeeklyTimeBudget;
  readonly time_investment_amount: number;
  readonly time_investment_unit: TimeInvestment['unit'];
  readonly time_investment_period: TimeInvestment['period'];
}

/**
 * A profile identifier for the gardener standing on one band.
 *
 * `profile_id_is_the_auth_user` makes a profile's own identifier its auth user's
 * identifier, so one figure has to serve as both, and a digit repeated into the
 * shape of a uuid is the cheapest thing that is different per band and readable
 * in a failure.
 *
 * @param at - Which band, by its place in the catalogue.
 * @returns A uuid nobody else in this file holds.
 */
function idFor(at: number): string {
  const digit = String(at);
  return `${digit.repeat(8)}-${digit.repeat(4)}-${digit.repeat(4)}-${digit.repeat(4)}-${digit.repeat(12)}`;
}

/**
 * One gardener per band, written the way the product wrote them.
 *
 * Every column but the band takes its own default, which is what a row created
 * by `ensure_profile` really holds: the band is the only thing about a profile
 * this migration reads.
 *
 * @returns The insert, as SQL.
 */
function gardenerPerBand(): string {
  const rows = WEEKLY_TIME_BUDGET_VALUES.map(
    (band, at) =>
      `('${idFor(at)}', '${idFor(at)}', 'America/Chicago', 'google', '${band}'::weekly_time_budget)`,
  );
  return `INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider, weekly_time_budget)
          VALUES ${rows.join(', ')};`;
}

/**
 * What every one of those gardeners holds once the migration has run.
 *
 * The database is built the way a real one reached this migration: every
 * migration before it, then the gardeners, then the migration itself. Applying
 * the whole run and inserting afterwards would measure the column defaults
 * instead, because a row written after the backfill is a row the backfill never
 * saw, and the defaults agree with the lowest band by design.
 *
 * @returns Each gardener's four columns, keyed on the band they picked.
 */
async function afterTheBackfill(): Promise<ReadonlyMap<WeeklyTimeBudget, StoredInvestment>> {
  const migrations = await loadMigrations();
  const database = new PGlite();
  try {
    await database.exec(await loadAuthShim());
    for (const migration of migrations)
      if (byMigrationOrder(migration.name, BACKFILL) < 0) await database.exec(migration.sql);
    await database.exec(gardenerPerBand());

    const backfill = migrations.find((migration) => migration.name === BACKFILL);
    if (backfill === undefined) throw new Error(`supabase/migrations holds no ${BACKFILL}.`);
    await database.exec(backfill.sql);

    const rows = await database.query<StoredInvestment>(
      `SELECT weekly_time_budget, time_investment_amount, time_investment_unit,
              time_investment_period
       FROM profiles;`,
    );
    return new Map(rows.rows.map((row) => [row.weekly_time_budget, row]));
  } finally {
    await database.close();
  }
}

/**
 * What one gardener's row says, read as the three parts of an investment.
 *
 * @param stored - The row.
 * @returns The investment it holds.
 */
function investmentOf(stored: StoredInvestment): TimeInvestment {
  return {
    amount: stored.time_investment_amount,
    unit: stored.time_investment_unit,
    period: stored.time_investment_period,
  };
}

describe('a gardener who already picked a band', () => {
  let gardeners: ReadonlyMap<WeeklyTimeBudget, StoredInvestment> = new Map();

  /**
   * The row of the gardener who stood on one band.
   *
   * It raises rather than returning nothing, because a band with no gardener is
   * a fault in this file rather than a claim about the migration, and saying so
   * by name beats an assertion about undefined.
   *
   * @param band - The band they picked.
   * @returns Their row.
   */
  function gardenerOn(band: WeeklyTimeBudget): StoredInvestment {
    const stored = gardeners.get(band);
    if (stored === undefined) throw new Error(`No gardener was written on ${band}.`);
    return stored;
  }

  beforeAll(async () => {
    gardeners = await afterTheBackfill();
  });

  it('is one gardener per band, so no band is measured by somebody else', () => {
    expect(gardeners.size).toBe(WEEKLY_TIME_BUDGET_VALUES.length);
  });

  it.each(WEEKLY_TIME_BUDGET_VALUES)('lands %s on the week it already bought', (band) => {
    // Against the domain's own table rather than against figures written out
    // here, because the mapping now exists twice, once in
    // `time_investment_for_band` and once in `@trellis/domain`, and the two
    // disagreeing is the failure this file is for.
    expect(investmentOf(gardenerOn(band))).toEqual(TIME_INVESTMENT_BY_WEEKLY_BAND[band]);
  });

  it.each(WEEKLY_TIME_BUDGET_VALUES)('keeps the band %s they picked', (band) => {
    expect(gardenerOn(band).weekly_time_budget).toBe(band);
  });
});
