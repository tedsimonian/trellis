import {
  AMOUNT_BOUNDS_BY_UNIT,
  TIME_PERIOD_VALUES,
  TIME_UNIT_VALUES,
  type TimeInvestment,
  type TimePeriod,
  type TimeUnit,
} from '@trellis/domain';

import { timeNoun } from '../garden/onboarding-copy';
import { PERIOD_LABEL, UNIT_LABEL, investmentPhrase } from './copy';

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

export interface TimeInvestmentView {
  readonly figure: string;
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
