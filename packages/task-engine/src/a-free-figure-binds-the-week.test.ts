import {
  WEEKLY_RELEASE_WINDOW_DAYS,
  MOST_JOBS_A_WEEK,
  bandOfInvestment,
  minutesAWeekOf,
  weeklyReleaseCap,
  type GardenSpace,
  type TimeInvestment,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  MINNEAPOLIS,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
} from './fixtures.test-helper.js';
import { replaySeason } from './replay.js';

/**
 * Whether a week no band names really buys a week of its own.
 *
 * The captain asked on 11 September 2026 for complete dynamic control over how
 * much time a gardener gives: "they can input 10 minutes a week, 1 hour a day,
 * 30 minutes bi-weekly, and so on". `every-weekly-band-binds.test.ts` measures
 * the five bands and stops there, and `time-investment.test.ts` measures what
 * the curve answers at a figure without planning anything with it. Neither of
 * them asks the question this one does, which is whether a figure the band
 * vocabulary cannot state reaches the planner at all: a view offering an hour a
 * day is a cosmetic control if the plan behind it hands out the same week it
 * handed out before.
 *
 * So every answer swept here is one `bandOfInvestment` reports as no band, and
 * the count is taken off a real `replaySeason` walk rather than off the curve.
 */

/**
 * The three crops each bed carries, which is `every-weekly-band-binds.test.ts`'s
 * own bed: three crops that all generate work in April, already growing, so the
 * exemption `WITHHOLDING_COST_BY_FAMILY` gives a sowing is not what is measured.
 */
const SOWN: readonly string[] = ['radish', 'lettuce', 'carrot'];

let crops: Awaited<ReturnType<typeof realCrops>>;

beforeAll(async () => {
  crops = await realCrops();
});

/** One bed with more work in it than the widest answer will pass. */
function bed(id: string): GardenSpace {
  return outdoorSpaceNamed(
    id,
    SOWN.map((slug) =>
      planting({
        id: `${id}-${slug}`,
        crop_slug: slug,
        status: 'active',
        current_stage_key: 'seedling',
        stage_entered_on: '2027-04-10',
        started_on: '2027-04-05',
      }),
    ),
  );
}

/**
 * How many jobs the real planner hands this gardener over one week.
 *
 * @param investment - The three parts the gardener stated on the view.
 * @returns The count released across the first whole spend of the window.
 */
function weekOf(investment: TimeInvestment): number {
  const season = replaySeason({
    spaces: [bed('space-0')],
    crops,
    climate: MINNEAPOLIS,
    forecast: forecastFrom(APRIL_DATES),
    from: APRIL_DATES[0] ?? '',
    timeInvestment: investment,
  });
  return season.days
    .slice(0, WEEKLY_RELEASE_WINDOW_DAYS)
    .reduce((total, day) => total + day.released.length, 0);
}

/** The captain's own three examples, in the three parts each is stated in. */
const TEN_MINUTES_A_WEEK: TimeInvestment = { amount: 10, unit: 'minute', period: 'week' };
const AN_HOUR_A_DAY: TimeInvestment = { amount: 1, unit: 'hour', period: 'day' };
const THIRTY_MINUTES_A_FORTNIGHT: TimeInvestment = {
  amount: 30,
  unit: 'minute',
  period: 'every_two_weeks',
};

/** Every answer that is not one of the five bands, which is what is swept. */
const OFF_THE_BANDS: readonly TimeInvestment[] = [
  AN_HOUR_A_DAY,
  THIRTY_MINUTES_A_FORTNIGHT,
  { amount: 45, unit: 'minute', period: 'week' },
  { amount: 2, unit: 'hour', period: 'month' },
  { amount: 5, unit: 'hour', period: 'year' },
];

describe('a week the band vocabulary cannot state', () => {
  it.each(OFF_THE_BANDS)('is not one of the five bands: %o', (investment) => {
    expect(bandOfInvestment(investment)).toBeNull();
  });

  it.each(OFF_THE_BANDS)('is planned with rather than rounded onto a band: %o', (investment) => {
    expect(weekOf(investment)).toBe(weeklyReleaseCap(minutesAWeekOf(investment)));
  });
});

describe('the three answers the captain asked for by name', () => {
  it('hands out a different week of work for each of them', () => {
    // Ascending by what each answer really comes to rather than by how long the
    // amount on the dial reads: thirty minutes a fortnight is fifteen minutes a
    // week, so it buys more than ten minutes a week and less than an hour a day.
    const weeks = [
      weekOf(TEN_MINUTES_A_WEEK),
      weekOf(THIRTY_MINUTES_A_FORTNIGHT),
      weekOf(AN_HOUR_A_DAY),
    ];

    expect(weeks).toStrictEqual([...weeks].sort((left, right) => left - right));
    expect(new Set(weeks).size).toBe(weeks.length);
  });

  it('gives the gardener who says an hour a day the most this product hands anybody', () => {
    expect(weekOf(AN_HOUR_A_DAY)).toBe(MOST_JOBS_A_WEEK);
  });

  it('reads a fortnight as half of its own amount each week, and plans that', () => {
    expect(minutesAWeekOf(THIRTY_MINUTES_A_FORTNIGHT)).toBe(15);
    expect(weekOf(THIRTY_MINUTES_A_FORTNIGHT)).toBe(weeklyReleaseCap(15));
    expect(weekOf(THIRTY_MINUTES_A_FORTNIGHT)).toBeGreaterThan(weekOf(TEN_MINUTES_A_WEEK));
  });
});
