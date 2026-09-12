import {
  TIME_INVESTMENT_UNTIL_ASKED,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  type TimeInvestment,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  timeInvestmentFrom,
  ACCOUNT_DEFAULT_TIME_INVESTMENT,
  TIME_INVESTMENT_COLUMNS,
} from './time-investment';

/**
 * What the account says a gardener's week holds, read out of whatever the
 * profile row arrived as.
 *
 * The same shape `reach.test.ts` holds beside it, and for the same reason: the
 * row is one gardener's own, the only way it can be malformed is a schema this
 * build does not know about, and the account default is what a fresh account
 * holds.
 *
 * It was one column and a band until `0051`, so what is swept here is three
 * columns rather than one label, and the sweep is over the enumeration
 * catalogue rather than over a list written down here: a period added to
 * `data/enums/time_period.yaml` is measured by this file with nothing in it to
 * change.
 */

/** A profile row as PostgREST hands it back. */
function row(investment: TimeInvestment): unknown {
  return {
    time_investment_amount: investment.amount,
    time_investment_unit: investment.unit,
    time_investment_period: investment.period,
  };
}

describe('what a fresh account holds', () => {
  it('is the week the domain says an unanswered question falls to', () => {
    // `0051` gave the three columns exactly that answer as their defaults, so a
    // row nobody has written and a read this module could not parse state the
    // same week. A second copy of those figures here is the drift this avoids.
    expect(ACCOUNT_DEFAULT_TIME_INVESTMENT).toStrictEqual(TIME_INVESTMENT_UNTIL_ASKED);
  });
});

describe('a row the read returned', () => {
  it('answers with the stored week, in every unit and period the catalogue declares', () => {
    for (const unit of TIME_UNIT_VALUES) {
      for (const period of TIME_PERIOD_VALUES) {
        const stored: TimeInvestment = { amount: 45, unit, period };

        expect(timeInvestmentFrom(row(stored))).toStrictEqual(stored);
      }
    }
  });

  it('names the three columns it reads, so the read and the schema cannot drift', () => {
    expect(TIME_INVESTMENT_COLUMNS).toBe(
      'time_investment_amount, time_investment_unit, time_investment_period',
    );
  });
});

describe('a row this build cannot read', () => {
  it('leaves the account default standing rather than raising', () => {
    expect(timeInvestmentFrom(null)).toStrictEqual(ACCOUNT_DEFAULT_TIME_INVESTMENT);
    expect(timeInvestmentFrom({})).toStrictEqual(ACCOUNT_DEFAULT_TIME_INVESTMENT);
    expect(timeInvestmentFrom('thirty_minutes')).toStrictEqual(ACCOUNT_DEFAULT_TIME_INVESTMENT);
    expect(
      timeInvestmentFrom({
        time_investment_amount: 30,
        time_investment_unit: 'fortnight',
        time_investment_period: 'week',
      }),
    ).toStrictEqual(ACCOUNT_DEFAULT_TIME_INVESTMENT);
    expect(
      timeInvestmentFrom({
        time_investment_amount: 30,
        time_investment_unit: 'minute',
        time_investment_period: 'half_a_season',
      }),
    ).toStrictEqual(ACCOUNT_DEFAULT_TIME_INVESTMENT);
  });

  it('is a row holding no time at all, which the account itself refuses', () => {
    // `time_investment_is_some_time` in `0051` states it on the table, and the
    // schema here states the same thing where a reader can check it: a row past
    // that constraint is a row this build cannot read rather than one to draw.
    for (const amount of [0, -10, 2.5]) {
      expect(
        timeInvestmentFrom({
          time_investment_amount: amount,
          time_investment_unit: 'minute',
          time_investment_period: 'week',
        }),
      ).toStrictEqual(ACCOUNT_DEFAULT_TIME_INVESTMENT);
    }
  });
});
