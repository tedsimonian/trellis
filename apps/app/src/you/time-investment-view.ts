import {
  AMOUNT_BOUNDS_BY_UNIT,
  TIME_INVESTMENT_BY_TIME_BUDGET_CHOICE,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  WEEKLY_TIME_BUDGET_VALUES,
  sameInvestment,
  type TimeInvestment,
  type TimePeriod,
  type TimeUnit,
  type WeeklyTimeBudget,
} from '@trellis/domain';

import { timeNoun } from '../garden/setup/onboarding-copy';
import { PERIOD_LABEL, TIME_CHOICE_LABEL, UNIT_LABEL, investmentPhrase } from './copy';

export interface Dial {
  readonly value: number;
  readonly noun: string;
  readonly fewerDisabled: boolean;
  readonly moreDisabled: boolean;
}

export interface Choice<Value> {
  readonly value: Value;
  readonly label: string;
  readonly selected: boolean;
}

export interface TimeChoice extends Choice<WeeklyTimeBudget> {
  readonly investment: TimeInvestment;
}

export interface TimeInvestmentView {
  readonly figure: string;
  readonly choices: readonly TimeChoice[];
  readonly exact: boolean;
  readonly dial: Dial;
  readonly units: readonly Choice<TimeUnit>[];
  readonly periods: readonly Choice<TimePeriod>[];
}

function dialFor(investment: TimeInvestment): Dial {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[investment.unit];
  return {
    value: investment.amount,
    noun: timeNoun(investment.amount, investment.unit),
    fewerDisabled: investment.amount <= bounds.least,
    moreDisabled: investment.amount >= bounds.most,
  };
}

export function timeInvestmentView(
  investment: TimeInvestment,
  periodLabel: Readonly<Record<TimePeriod, string>> = PERIOD_LABEL,
): TimeInvestmentView {
  const choices = WEEKLY_TIME_BUDGET_VALUES.map((band) => ({
    value: band,
    label: TIME_CHOICE_LABEL[band],
    investment: TIME_INVESTMENT_BY_TIME_BUDGET_CHOICE[band],
    selected: sameInvestment(TIME_INVESTMENT_BY_TIME_BUDGET_CHOICE[band], investment),
  }));
  return {
    figure: investmentPhrase(investment),
    choices,
    exact: !choices.some((choice) => choice.selected),
    dial: dialFor(investment),
    units: TIME_UNIT_VALUES.map((unit) => ({
      value: unit,
      label: UNIT_LABEL[unit],
      selected: unit === investment.unit,
    })),
    periods: TIME_PERIOD_VALUES.map((period) => ({
      value: period,
      label: periodLabel[period],
      selected: period === investment.period,
    })),
  };
}
