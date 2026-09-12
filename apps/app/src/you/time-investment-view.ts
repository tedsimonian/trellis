import {
  AMOUNT_BOUNDS_BY_UNIT,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  type TimeInvestment,
  type TimePeriod,
  type TimeUnit,
} from '@trellis/domain';

import { timeNoun } from '../onboarding/copy';
import { PERIOD_LABEL, UNIT_LABEL, investmentPhrase } from './copy';

/**
 * What the Time investment view offers, decided once and drawn by the screen.
 *
 * The captain asked on 11 September 2026 for complete dynamic control over how
 * much time a gardener can invest: a number dial that changes with the unit, a
 * unit selector of hours and minutes, and a length selector of day, week,
 * bi-weekly, monthly and yearly. So the view is three controls over one answer,
 * and this is the whole of what they offer.
 *
 * It is pure, in the split every other surface in this app keeps: the rules are
 * here and `screens/time-investment-screen.tsx` draws what they say. The three
 * claims worth testing are all here rather than in a rendered tree, which are
 * that the dial shuts at the ends of its own unit's bounds, that both selectors
 * offer the catalogue's own vocabulary in the catalogue's own order, and that
 * exactly one choice in each stack is marked.
 *
 * **Nothing here counts the units or the periods.** Both lists are read off the
 * enumeration catalogue, so a period added to `data/enums/time_period.yaml` is
 * offered by this view with nothing in it to change.
 */

/** The number dial, as the counting panel takes it. */
export interface Dial {
  /** The amount the dial stands at. */
  readonly value: number;
  /** What is being counted, agreeing with the figure in front of it. */
  readonly noun: string;
  /** True where the amount is already at the smallest this unit's dial states. */
  readonly fewerDisabled: boolean;
  /** True where it is already at the largest. */
  readonly moreDisabled: boolean;
}

/** One control in a stack of them, with the words on it and whether it is marked. */
export interface Choice<Value> {
  /** What pressing it answers. */
  readonly value: Value;
  /** The words on it. */
  readonly label: string;
  /** True where this is the answer that stands. */
  readonly selected: boolean;
}

/** The whole view: the figure in plain words, the dial, and the two stacks. */
export interface TimeInvestmentView {
  /** The answer the three controls have come to, said in plain words. */
  readonly figure: string;
  /** The number dial. */
  readonly dial: Dial;
  /** Hours and minutes, in the catalogue's own order. */
  readonly units: readonly Choice<TimeUnit>[];
  /** Every period the catalogue declares, in the catalogue's own order. */
  readonly periods: readonly Choice<TimePeriod>[];
}

/**
 * The dial the standing amount sits on.
 *
 * **An absurd combination is unreachable at the control rather than refused
 * afterwards**, which is what the two shut states are for: the bounds are the
 * domain's own, per unit, so a dial in minutes stops short of the hour the unit
 * selector beside it already says, and a dial in hours stops at half a day,
 * which is the most of the shortest period on offer.
 *
 * @param investment - What stands.
 * @returns What the counting panel draws.
 */
function dialFor(investment: TimeInvestment): Dial {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[investment.unit];
  return {
    value: investment.amount,
    noun: timeNoun(investment.amount, investment.unit),
    fewerDisabled: investment.amount <= bounds.least,
    moreDisabled: investment.amount >= bounds.most,
  };
}

/**
 * The view over the answer that stands.
 *
 * @param investment - The three parts the gardener has given so far.
 * @returns The figure, the dial and the two stacks of choices.
 */
export function timeInvestmentView(investment: TimeInvestment): TimeInvestmentView {
  return {
    figure: investmentPhrase(investment),
    dial: dialFor(investment),
    units: TIME_UNIT_VALUES.map((unit) => ({
      value: unit,
      label: UNIT_LABEL[unit],
      selected: unit === investment.unit,
    })),
    periods: TIME_PERIOD_VALUES.map((period) => ({
      value: period,
      label: PERIOD_LABEL[period],
      selected: period === investment.period,
    })),
  };
}
