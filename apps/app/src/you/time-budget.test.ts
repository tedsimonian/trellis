import { WEEKLY_TIME_BUDGET_VALUES } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { timeBudgetFrom, ACCOUNT_DEFAULT_TIME_BUDGET, TIME_BUDGET_COLUMNS } from './time-budget';

/**
 * What the account says a gardener's week holds, read out of whatever the
 * profile row arrived as.
 *
 * The same shape `reach.test.ts` holds beside it, and for the same reason: the
 * row is one gardener's own, the only way it can be malformed is a schema this
 * build does not know about, and the account default is what a fresh account
 * holds.
 */

/** A profile row as PostgREST hands it back. */
function row(budget: string): unknown {
  return { weekly_time_budget: budget };
}

describe('what a fresh account holds', () => {
  it('is the lowest band, read off the order the catalogue declares', () => {
    // `data/enums/weekly_time_budget.yaml` orders the bands low to high
    // "because an unanswered question falls to the lowest band", and 0012 gave
    // the column the same value as its default. A second copy of that figure
    // here is the drift this avoids.
    expect(ACCOUNT_DEFAULT_TIME_BUDGET).toBe(WEEKLY_TIME_BUDGET_VALUES[0]);
  });
});

describe('a row the read returned', () => {
  it('answers with the stored band, for every one the catalogue declares', () => {
    for (const budget of WEEKLY_TIME_BUDGET_VALUES) {
      expect(timeBudgetFrom(row(budget))).toBe(budget);
    }
  });

  it('names the one column it reads, so the read and the schema cannot drift', () => {
    expect(TIME_BUDGET_COLUMNS).toBe('weekly_time_budget');
  });
});

describe('a row this build cannot read', () => {
  it('leaves the account default standing rather than raising', () => {
    expect(timeBudgetFrom(null)).toBe(ACCOUNT_DEFAULT_TIME_BUDGET);
    expect(timeBudgetFrom({})).toBe(ACCOUNT_DEFAULT_TIME_BUDGET);
    expect(timeBudgetFrom(row('half_an_afternoon'))).toBe(ACCOUNT_DEFAULT_TIME_BUDGET);
    expect(timeBudgetFrom('thirty_minutes')).toBe(ACCOUNT_DEFAULT_TIME_BUDGET);
  });
});
