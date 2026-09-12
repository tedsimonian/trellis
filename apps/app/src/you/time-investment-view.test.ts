import {
  AMOUNT_BOUNDS_BY_UNIT,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  withAmountStep,
  withUnit,
  type TimeInvestment,
  type TimeUnit,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { investmentPhrase } from './copy';
import { timeInvestmentView } from './time-investment-view';

/**
 * What the Time investment view offers.
 *
 * Every claim is made against the enumeration catalogue and the domain's own
 * bounds rather than against a figure written here, so a unit or a period added
 * to `data/enums/` is swept by this file with nothing in it to change.
 */

/** A week, so a case can state the one part it is about and no more. */
function investment(parts: Partial<TimeInvestment> = {}): TimeInvestment {
  return { amount: 30, unit: 'minute', period: 'week', ...parts };
}

/**
 * The smallest and the largest amount a unit's own dial states, in that order.
 *
 * A pair rather than a list, so a case can name both ends without either of
 * them reading as possibly absent.
 */
function ends(unit: TimeUnit): readonly [TimeInvestment, TimeInvestment] {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[unit];
  return [investment({ amount: bounds.least, unit }), investment({ amount: bounds.most, unit })];
}

describe('the number dial', () => {
  it('stands at the amount the gardener gave, with the noun that agrees with it', () => {
    expect(timeInvestmentView(investment({ amount: 1, unit: 'hour' })).dial).toMatchObject({
      value: 1,
      noun: 'hour',
    });
    expect(timeInvestmentView(investment({ amount: 45 })).dial).toMatchObject({
      value: 45,
      noun: 'minutes',
    });
  });

  it('shuts at each end of its own unit’s bounds, so an absurd answer is unreachable', () => {
    // The captain asked for a dial that changes with the unit selector, and this
    // is where that bites: the two dials stop at different figures, because
    // sixty minutes is an hour the selector beside it already says, and twelve
    // hours is half of the shortest period on offer.
    for (const unit of TIME_UNIT_VALUES) {
      const bounds = AMOUNT_BOUNDS_BY_UNIT[unit];
      const [least, most] = ends(unit);

      expect(timeInvestmentView(least).dial).toMatchObject({
        fewerDisabled: true,
        moreDisabled: false,
      });
      expect(timeInvestmentView(most).dial).toMatchObject({
        fewerDisabled: false,
        moreDisabled: true,
      });
      // A press at a shut end is refused rather than rounding somewhere else.
      expect(withAmountStep(least, -1).amount).toBe(bounds.least);
      expect(withAmountStep(most, 1).amount).toBe(bounds.most);
    }
  });

  it('is open at every amount the dial can be walked to in between', () => {
    for (const unit of TIME_UNIT_VALUES) {
      const bounds = AMOUNT_BOUNDS_BY_UNIT[unit];
      let standing = investment({ amount: bounds.least, unit });
      while (standing.amount < bounds.most) {
        standing = withAmountStep(standing, 1);
        const { dial } = timeInvestmentView(standing);
        expect(dial.fewerDisabled).toBe(false);
        expect(dial.moreDisabled).toBe(standing.amount === bounds.most);
      }
      expect(standing.amount).toBe(bounds.most);
    }
  });

  it('lands inside the new dial’s bounds wherever the unit is changed under it', () => {
    // `withUnit` snaps rather than refusing, and this is the half that matters
    // here: whatever it lands on, the dial drawn over it is a dial that can
    // really state the figure standing on it.
    for (const unit of TIME_UNIT_VALUES) {
      for (const other of TIME_UNIT_VALUES) {
        for (const end of ends(unit)) {
          const moved = withUnit(end, other);
          const bounds = AMOUNT_BOUNDS_BY_UNIT[other];

          expect(moved.amount).toBeGreaterThanOrEqual(bounds.least);
          expect(moved.amount).toBeLessThanOrEqual(bounds.most);
          expect(timeInvestmentView(moved).dial.value).toBe(moved.amount);
        }
      }
    }
  });
});

describe('the two stacks of choices', () => {
  it('offers the catalogue’s own vocabulary, in the catalogue’s own order', () => {
    const view = timeInvestmentView(investment());

    expect(view.units.map((choice) => choice.value)).toStrictEqual([...TIME_UNIT_VALUES]);
    expect(view.periods.map((choice) => choice.value)).toStrictEqual([...TIME_PERIOD_VALUES]);
  });

  it('marks the one answer that stands, in each stack', () => {
    for (const unit of TIME_UNIT_VALUES) {
      for (const period of TIME_PERIOD_VALUES) {
        const view = timeInvestmentView(investment({ amount: 1, unit, period }));

        expect(
          view.units.filter((choice) => choice.selected).map((choice) => choice.value),
        ).toStrictEqual([unit]);
        expect(
          view.periods.filter((choice) => choice.selected).map((choice) => choice.value),
        ).toStrictEqual([period]);
      }
    }
  });

  it('says what each control does, in the words the copy module holds', () => {
    const view = timeInvestmentView(investment());

    for (const choice of [...view.units, ...view.periods]) {
      expect(choice.label).not.toBe('');
    }
  });
});

describe('the figure the view states back', () => {
  it('is the phrase the row on the tab and the failure card already say', () => {
    // One wording, so the view a gardener sets the answer on, the row they read
    // it off and the sentence said when the account refuses it cannot disagree.
    for (const period of TIME_PERIOD_VALUES) {
      const standing = investment({ period });

      expect(timeInvestmentView(standing).figure).toBe(investmentPhrase(standing));
    }
  });
});
