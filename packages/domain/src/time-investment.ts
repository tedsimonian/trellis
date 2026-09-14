import { positiveInt, type PositiveInt } from './brands.js';
import {
  WEEKLY_TIME_BUDGET_VALUES,
  type TimePeriod,
  type TimeUnit,
  type WeeklyTimeBudget,
} from './generated/enums.js';

const MINUTES_PER_HOUR = 60;

// The mean Gregorian year: 365 days, a leap day every fourth year, none in a century year, and one again every four hundredth.
const MEAN_GREGORIAN_YEAR_DAYS = 365.2425;

const MONTHS_IN_A_YEAR = 12;

const MINUTES_IN_ONE: Readonly<Record<TimeUnit, number>> = {
  minute: 1,
  hour: MINUTES_PER_HOUR,
};

const DAYS_IN_A_PERIOD: Readonly<Record<TimePeriod, number>> = {
  day: 1,
  week: 7,
  every_two_weeks: 14,
  month: MEAN_GREGORIAN_YEAR_DAYS / MONTHS_IN_A_YEAR,
  year: MEAN_GREGORIAN_YEAR_DAYS,
};

export interface TimeInvestment {
  readonly amount: PositiveInt;
  readonly unit: TimeUnit;
  readonly period: TimePeriod;
}

export function minutesOf(investment: TimeInvestment): number {
  return investment.amount * MINUTES_IN_ONE[investment.unit];
}

export function minutesAWeekOf(investment: TimeInvestment): number {
  return (minutesOf(investment) * DAYS_IN_A_PERIOD.week) / DAYS_IN_A_PERIOD[investment.period];
}

export interface CurveAnchor {
  readonly minutesAWeek: number;
  readonly figure: number;
}

export interface Curve {
  readonly anchors: readonly [CurveAnchor, ...CurveAnchor[]];
  readonly floor: number;
}

function ceilingOf(curve: Curve): CurveAnchor {
  const [first] = curve.anchors;
  return curve.anchors.reduce(
    (furthest, anchor) => (anchor.minutesAWeek > furthest.minutesAWeek ? anchor : furthest),
    first,
  );
}

function rawFigureAt(
  anchors: readonly [CurveAnchor, ...CurveAnchor[]],
  minutesAWeek: number,
): number {
  const [first] = anchors;
  if (minutesAWeek <= first.minutesAWeek) {
    return (first.figure * minutesAWeek) / first.minutesAWeek;
  }

  let lower = first;
  for (const upper of anchors) {
    if (minutesAWeek <= upper.minutesAWeek) {
      const run = upper.minutesAWeek - lower.minutesAWeek;
      return (
        lower.figure + ((upper.figure - lower.figure) * (minutesAWeek - lower.minutesAWeek)) / run
      );
    }
    lower = upper;
  }
  return lower.figure;
}

export function alongTheCurve(curve: Curve, minutesAWeek: number): number {
  return Math.max(curve.floor, Math.round(rawFigureAt(curve.anchors, minutesAWeek)));
}

const WEEKLY_RELEASE_CAP_CURVE: Curve = {
  anchors: [
    { minutesAWeek: 10, figure: 2 },
    { minutesAWeek: 30, figure: 5 },
    { minutesAWeek: 60, figure: 7 },
    { minutesAWeek: 120, figure: 9 },
    { minutesAWeek: 150, figure: 10 },
  ],
  floor: 1,
};

export const MOST_JOBS_A_WEEK = ceilingOf(WEEKLY_RELEASE_CAP_CURVE).figure;

export const FEWEST_JOBS_A_WEEK = WEEKLY_RELEASE_CAP_CURVE.floor;

export function weeklyReleaseCap(minutesAWeek: number): number {
  return alongTheCurve(WEEKLY_RELEASE_CAP_CURVE, minutesAWeek);
}

export interface AmountBounds {
  readonly least: number;
  readonly most: number;
  readonly step: number;
}

export const AMOUNT_BOUNDS_BY_UNIT: Readonly<Record<TimeUnit, AmountBounds>> = {
  minute: { least: 5, most: 55, step: 5 },
  hour: { least: 1, most: 12, step: 1 },
};

function nearestAmount(amount: number, unit: TimeUnit): PositiveInt {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[unit];
  const stepped = Math.round(amount / bounds.step) * bounds.step;
  return positiveInt(Math.min(bounds.most, Math.max(bounds.least, stepped)));
}

export function withAmountStep(investment: TimeInvestment, steps: number): TimeInvestment {
  const bounds = AMOUNT_BOUNDS_BY_UNIT[investment.unit];
  return {
    ...investment,
    amount: nearestAmount(investment.amount + steps * bounds.step, investment.unit),
  };
}

export function withUnit(investment: TimeInvestment, unit: TimeUnit): TimeInvestment {
  if (unit === investment.unit) return investment;
  return {
    ...investment,
    amount: nearestAmount(minutesOf(investment) / MINUTES_IN_ONE[unit], unit),
    unit,
  };
}

export const TIME_INVESTMENT_BY_WEEKLY_BAND: Readonly<Record<WeeklyTimeBudget, TimeInvestment>> = {
  ten_minutes: { amount: positiveInt(10), unit: 'minute', period: 'week' },
  thirty_minutes: { amount: positiveInt(30), unit: 'minute', period: 'week' },
  one_hour: { amount: positiveInt(1), unit: 'hour', period: 'week' },
  two_hours: { amount: positiveInt(2), unit: 'hour', period: 'week' },
  hour_plus: { amount: positiveInt(3), unit: 'hour', period: 'week' },
};

export const TIME_INVESTMENT_UNTIL_ASKED: TimeInvestment =
  TIME_INVESTMENT_BY_WEEKLY_BAND[WEEKLY_TIME_BUDGET_VALUES[0]];

export function timeInvestmentForBand(band: WeeklyTimeBudget | null): TimeInvestment | null {
  return band === null ? null : TIME_INVESTMENT_BY_WEEKLY_BAND[band];
}

export function sameInvestment(one: TimeInvestment, other: TimeInvestment): boolean {
  return one.amount === other.amount && one.unit === other.unit && one.period === other.period;
}

export function bandOfInvestment(investment: TimeInvestment | null): WeeklyTimeBudget | null {
  if (investment === null) return null;
  const said = investment;
  return (
    WEEKLY_TIME_BUDGET_VALUES.find((band) =>
      sameInvestment(TIME_INVESTMENT_BY_WEEKLY_BAND[band], said),
    ) ?? null
  );
}

export function minutesAWeekForBand(band: WeeklyTimeBudget | null): number | null {
  const investment = timeInvestmentForBand(band);
  return investment === null ? null : minutesAWeekOf(investment);
}
