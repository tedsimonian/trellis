import { describe, expect, it } from 'vitest';

import { WEEKLY_TIME_BUDGET_VALUES, type WeeklyTimeBudget } from './generated/enums.js';
import {
  AMOUNT_BOUNDS_BY_UNIT,
  FEWEST_JOBS_A_WEEK,
  MOST_JOBS_A_WEEK,
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  TIME_INVESTMENT_UNTIL_ASKED,
  alongTheCurve,
  bandOfInvestment,
  minutesAWeekOf,
  minutesOf,
  weeklyReleaseCap,
  withAmountStep,
  withUnit,
  type Curve,
  type TimeInvestment,
} from './time-investment.js';

/**
 * The caps the band-keyed table held, band for band.
 *
 * Written out here rather than imported, because the table it came from is
 * deleted: this is the claim that moving to a free figure changed nobody's
 * week, and a claim has to state the figures it is about.
 */
const CAP_THE_BAND_BOUGHT: Readonly<Record<WeeklyTimeBudget, number>> = {
  ten_minutes: 2,
  thirty_minutes: 5,
  one_hour: 7,
  two_hours: 9,
  hour_plus: 10,
};

describe('minutesAWeekOf', () => {
  it('reads the three examples the captain gave', () => {
    expect(minutesAWeekOf({ amount: 10, unit: 'minute', period: 'week' })).toBe(10);
    expect(minutesAWeekOf({ amount: 1, unit: 'hour', period: 'day' })).toBe(420);
    expect(minutesAWeekOf({ amount: 30, unit: 'minute', period: 'every_two_weeks' })).toBe(15);
  });

  it('reads a month as a twelfth of a year rather than as four weeks', () => {
    const aMonth = minutesAWeekOf({ amount: 12, unit: 'hour', period: 'month' });
    const aYear = minutesAWeekOf({ amount: 12, unit: 'hour', period: 'year' });
    expect(aMonth).toBeCloseTo(aYear * 12, 10);
  });

  it('states the amount alone in minutes, with nothing said about how often', () => {
    expect(minutesOf({ amount: 2, unit: 'hour', period: 'year' })).toBe(120);
    expect(minutesOf({ amount: 45, unit: 'minute', period: 'day' })).toBe(45);
  });
});

describe('alongTheCurve', () => {
  /** Two anchors, so every arm of the reader is reachable in one fixture. */
  const CURVE: Curve = {
    anchors: [
      { minutesAWeek: 10, figure: 2 },
      { minutesAWeek: 30, figure: 6 },
    ],
    floor: 1,
  };

  it('answers each anchor exactly', () => {
    expect(alongTheCurve(CURVE, 10)).toBe(2);
    expect(alongTheCurve(CURVE, 30)).toBe(6);
  });

  it('runs straight between two anchors', () => {
    expect(alongTheCurve(CURVE, 20)).toBe(4);
  });

  it('runs back to the origin below the first anchor', () => {
    expect(alongTheCurve(CURVE, 5)).toBe(1);
  });

  it('is flat past the last anchor', () => {
    expect(alongTheCurve(CURVE, 1000)).toBe(6);
  });

  it('never answers below its own floor', () => {
    expect(alongTheCurve(CURVE, 0.01)).toBe(1);
    expect(alongTheCurve(CURVE, 0)).toBe(1);
  });
});

describe('weeklyReleaseCap', () => {
  it('hands a gardener who asked for almost nothing one job a week', () => {
    expect(weeklyReleaseCap(minutesAWeekOf({ amount: 5, unit: 'minute', period: 'year' }))).toBe(
      FEWEST_JOBS_A_WEEK,
    );
  });

  it('saturates rather than climbing for ever', () => {
    expect(weeklyReleaseCap(minutesAWeekOf({ amount: 12, unit: 'hour', period: 'day' }))).toBe(
      MOST_JOBS_A_WEEK,
    );
  });

  it('climbs as the week gets longer', () => {
    expect(weeklyReleaseCap(10)).toBeLessThan(weeklyReleaseCap(30));
    expect(weeklyReleaseCap(30)).toBeLessThan(weeklyReleaseCap(60));
    expect(weeklyReleaseCap(60)).toBeLessThan(weeklyReleaseCap(120));
  });
});

describe('TIME_INVESTMENT_BY_WEEKLY_BAND', () => {
  it.each(WEEKLY_TIME_BUDGET_VALUES)('buys %s exactly the week it already had', (band) => {
    const investment = TIME_INVESTMENT_BY_WEEKLY_BAND[band];
    expect(weeklyReleaseCap(minutesAWeekOf(investment))).toBe(CAP_THE_BAND_BOUGHT[band]);
  });

  it.each(WEEKLY_TIME_BUDGET_VALUES)('leaves %s on a dial the gardener can move', (band) => {
    const investment = TIME_INVESTMENT_BY_WEEKLY_BAND[band];
    const bounds = AMOUNT_BOUNDS_BY_UNIT[investment.unit];
    expect(investment.amount).toBeGreaterThanOrEqual(bounds.least);
    expect(investment.amount).toBeLessThanOrEqual(bounds.most);
    expect(investment.amount % bounds.step).toBe(0);
  });

  it('falls to the lowest band where nobody was asked', () => {
    expect(TIME_INVESTMENT_UNTIL_ASKED).toEqual(
      TIME_INVESTMENT_BY_WEEKLY_BAND[WEEKLY_TIME_BUDGET_VALUES[0]],
    );
  });
});

describe('withUnit', () => {
  it('leaves an investment already in that unit exactly as it stands', () => {
    const standing: TimeInvestment = { amount: 30, unit: 'minute', period: 'week' };
    expect(withUnit(standing, 'minute')).toBe(standing);
  });

  it('snaps half an hour up to one, because the hour dial has no halves', () => {
    expect(withUnit({ amount: 30, unit: 'minute', period: 'week' }, 'hour')).toEqual({
      amount: 1,
      unit: 'hour',
      period: 'week',
    });
  });

  it('snaps two hours down to the most the minute dial can say', () => {
    expect(withUnit({ amount: 2, unit: 'hour', period: 'day' }, 'minute')).toEqual({
      amount: AMOUNT_BOUNDS_BY_UNIT.minute.most,
      unit: 'minute',
      period: 'day',
    });
  });

  it('snaps five minutes up to the least the hour dial can say', () => {
    expect(withUnit({ amount: 5, unit: 'minute', period: 'week' }, 'hour')).toEqual({
      amount: AMOUNT_BOUNDS_BY_UNIT.hour.least,
      unit: 'hour',
      period: 'week',
    });
  });

  it('keeps the period, because changing the unit says nothing about how often', () => {
    expect(withUnit({ amount: 45, unit: 'minute', period: 'every_two_weeks' }, 'hour').period).toBe(
      'every_two_weeks',
    );
  });
});

describe('withAmountStep', () => {
  it('moves the dial by its own step', () => {
    expect(withAmountStep({ amount: 30, unit: 'minute', period: 'week' }, 1).amount).toBe(35);
    expect(withAmountStep({ amount: 30, unit: 'minute', period: 'week' }, -1).amount).toBe(25);
  });

  it('stops at each end rather than running past it', () => {
    expect(withAmountStep({ amount: 55, unit: 'minute', period: 'week' }, 1).amount).toBe(55);
    expect(withAmountStep({ amount: 5, unit: 'minute', period: 'week' }, -1).amount).toBe(5);
    expect(withAmountStep({ amount: 12, unit: 'hour', period: 'day' }, 1).amount).toBe(12);
    expect(withAmountStep({ amount: 1, unit: 'hour', period: 'day' }, -1).amount).toBe(1);
  });

  it('leaves the unit and the period where they were', () => {
    expect(withAmountStep({ amount: 2, unit: 'hour', period: 'month' }, 1)).toEqual({
      amount: 3,
      unit: 'hour',
      period: 'month',
    });
  });
});

describe('bandOfInvestment', () => {
  it.each(WEEKLY_TIME_BUDGET_VALUES)('recognises %s by all three of its parts', (band) => {
    expect(bandOfInvestment(TIME_INVESTMENT_BY_WEEKLY_BAND[band])).toBe(band);
  });

  it('answers nothing for a figure no band names', () => {
    expect(bandOfInvestment({ amount: 25, unit: 'minute', period: 'day' })).toBeNull();
  });

  it('answers nothing for the same quantity said another way', () => {
    // One hour every two weeks is thirty minutes a week, and `one_hour` is an
    // hour a week, so the quantity matching is not what makes a band.
    expect(bandOfInvestment({ amount: 1, unit: 'hour', period: 'every_two_weeks' })).toBeNull();
  });

  it('answers nothing where nobody was asked', () => {
    expect(bandOfInvestment(null)).toBeNull();
  });
});
