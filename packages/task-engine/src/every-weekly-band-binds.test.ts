import {
  WEEKLY_RELEASE_WINDOW_DAYS,
  WEEKLY_TIME_BUDGET_VALUES,
  minutesAWeekForBand,
  timeInvestmentForBand,
  weeklyReleaseCap,
  type GardenSpace,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  MINNEAPOLIS,
  contextAt,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
} from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { replaySeason } from './replay.js';
import { validateCandidates } from './validate.js';

/**
 * Whether the weekly cap is the cap a gardener actually meets, at every band.
 *
 * The captain added `one_hour` and `two_hours` on 5 September 2026 and the two
 * new numbers are 7 and 9, both of them under the 10 the top band already had.
 * A cap that is never the binding one changes nothing a gardener could notice,
 * so two new bands would be two new words and the same week of work, and the
 * catalogue itself had been carrying the claim that would make that true: it
 * said the top band was left open "because past an hour the caps that already
 * exist bind before this one does".
 *
 * **They bind, and it is measured here rather than reasoned about.** Every one
 * of the five releases exactly its own number over the first week of a real
 * plan, on one bed, on two and on three. The same bed with no band answered
 * releases 19 in that week, measured on 5 September 2026, against the 21 that
 * `maxReleasedPerSpacePerDay` allows one space across seven days: so there is
 * more work in the garden than any band passes, the weekly cap is what withholds
 * the rest, and a sixth band above the top one would be the first that could
 * bind on nothing.
 *
 * That is also the claim `WEEKLY_RELEASE_CAP_CURVE` is retuned against. Its
 * anchors are a stated volume rather than a measurement, and this file measures
 * the one thing about them that is not a matter of taste: that moving one moves
 * a gardener's week.
 *
 * The bands are what is swept because the bands are what shipped, and every one
 * of them is an anchor of that curve at the minutes it comes to, so a band is
 * still the sharpest question to ask of it. What the curve answers between two
 * anchors is a free figure nobody had until now, and `time-investment.test.ts`
 * is where the reading itself is held.
 */

/**
 * The three crops each bed carries, chosen because all three generate work in
 * April, and every one of them already growing.
 *
 * **Growing rather than planned, and that is load bearing**, which is
 * `replay.test.ts`'s own reason said again: `WITHHOLDING_COST_BY_FAMILY` puts a
 * sowing and the trip that funds it outside the cap altogether, so a bed of
 * `planned` plantings would measure the exemption rather than the band.
 */
const SOWN: readonly string[] = ['radish', 'lettuce', 'carrot'];

let crops: Awaited<ReturnType<typeof realCrops>>;

beforeAll(async () => {
  crops = await realCrops();
});

/** One bed with more work in it than the widest band will pass. */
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
 * How many jobs a garden of this many beds really hands over in one week.
 *
 * One week and not the whole plan, because the cap is a trailing-window promise
 * and `WEEKLY_RELEASE_WINDOW_DAYS` is that window: one week of the plan is one
 * whole spend of it.
 *
 * @param beds - How many beds the gardener has.
 * @param band - The band, or null where the question was never asked.
 * @returns The count released across every bed over the first week.
 */
function weekOf(beds: number, band: WeeklyTimeBudget | null): number {
  const season = replaySeason({
    spaces: Array.from({ length: beds }, (_unused, index) => bed(`space-${String(index)}`)),
    crops,
    climate: MINNEAPOLIS,
    forecast: forecastFrom(APRIL_DATES),
    from: APRIL_DATES[0] ?? '',
    // The three parts the band comes to rather than the band, because a season
    // is described by what the gardener said they would give and the crossing
    // to minutes a week is made once on the way into the pass.
    timeInvestment: timeInvestmentForBand(band),
  });
  return season.days
    .slice(0, WEEKLY_RELEASE_WINDOW_DAYS)
    .reduce((total, day) => total + day.released.length, 0);
}

/**
 * How many jobs a week a band asks for.
 *
 * Composed rather than looked up, because there is no per-band table any more:
 * the answer is an amount, a unit and a period, `minutesAWeekForBand` is what
 * a band comes to in the figure the planner reads, and `weeklyReleaseCap` reads
 * that figure off one curve. Every anchor of that curve is one of the retired
 * table's own figures at the minutes the band it came from states, so every
 * count below is the count that table stated.
 *
 * It raises on the null nobody asks for here, because a band this file names is
 * a band the catalogue declares and a missing figure would be a fault in the
 * crossing rather than a claim about the week.
 *
 * @param band - The band.
 * @returns Jobs a week.
 */
function capOf(band: WeeklyTimeBudget): number {
  const minutesAWeek = minutesAWeekForBand(band);
  if (minutesAWeek === null) throw new Error(`${band} comes to no figure at all.`);
  return weeklyReleaseCap(minutesAWeek);
}

/** Every band, paired with what the curve promises it. */
const BANDS: readonly (readonly [WeeklyTimeBudget, number])[] = WEEKLY_TIME_BUDGET_VALUES.map(
  (band) => [band, capOf(band)] as const,
);

describe('every band the vocabulary declares', () => {
  it.each(BANDS)('hands a one bed gardener the %s week, which is %i jobs', (band, cap) => {
    expect(weekOf(1, band)).toBe(cap);
  });

  it('is a different week from every other band, in the order the catalogue states', () => {
    const weeks = WEEKLY_TIME_BUDGET_VALUES.map((band) => weekOf(1, band));

    expect(weeks).toStrictEqual([...weeks].sort((left, right) => left - right));
    expect(new Set(weeks).size).toBe(weeks.length);
  });

  it('spends the gardener’s week and not each bed’s, however many beds there are', () => {
    // The captain's decision of 12 August 2026: one hour a week, not one hour
    // per bed. So the band is what the week costs whatever the garden is, and
    // three beds is where a per-space reading would show as three times the
    // number rather than the same one.
    for (const [band, cap] of BANDS) {
      expect(weekOf(2, band)).toBe(cap);
      expect(weekOf(3, band)).toBe(cap);
    }
  });
});

describe('the cap is what withholds the rest', () => {
  it('leaves work on the table at the widest band, so no band binds on nothing', () => {
    // 19 on 5 September 2026, against the 21 the per-space day cap allows across
    // seven days. Asserted as an inequality rather than as that figure, because
    // what has to stay true is that the garden has more work in it than the
    // widest band passes; the figure itself moves whenever the engine does.
    const widest = Math.max(...BANDS.map(([, cap]) => cap));

    expect(weekOf(1, null)).toBeGreaterThan(widest);
  });
});

describe('the reason a withheld job carries', () => {
  it.each(BANDS)(
    'names the %s gardener’s own number, %i, and not a cap they never saw',
    async (band, cap) => {
      // Straight at `rejectForVolume` through the validator, with the week already
      // spent, so the weekly arm is the one that answers rather than the day cap
      // beneath it. Onboarding step 4 promises "how many jobs I hand you in a
      // week", so the reason has to be that promise read back.
      const context = await contextAt(
        '2027-04-15',
        SOWN.map((slug) =>
          planting({
            id: `p-${slug}`,
            crop_slug: slug,
            status: 'active',
            current_stage_key: 'seedling',
          }),
        ),
        { minutesAWeek: minutesAWeekForBand(band), releasedThisWeek: cap },
      );
      const { candidates } = generateCandidates(context);
      const { validated, judged } = validateCandidates(context, candidates);

      expect(validated).toHaveLength(0);
      expect(judged.map((row) => row.reason)).toContain(
        `this gardener asked for ${String(cap)} jobs a week and has already had ` +
          `${String(cap)} in the last ${String(WEEKLY_RELEASE_WINDOW_DAYS)} days`,
      );
    },
  );
});
