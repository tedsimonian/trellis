import {
  TASK_VOLUME_CAPS,
  minutesAWeekForBand,
  weeklyReleaseCap,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';
import { APRIL_DATES, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * The weekly time budget, which is the only input a gardener gives that changes
 * how much work the engine hands them.
 *
 * Onboarding step 4 makes the promise in those words: "This sets how many jobs
 * I hand you in a week. It does not decide what you can grow." So the claim
 * under test is a difference in count and never a difference in kind, and the
 * last case here is the one that proves the second half of that sentence:
 * whatever the band, the candidates offered are the same candidates and only
 * the number released moves.
 *
 * The question is still put as a band here, because setting up still offers
 * five of them and a gardener who has answered nothing else stands on one. What
 * the engine reads is the figure that band comes to, so the crossing is made
 * once, at the seam where a gardener's own words meet the planner.
 */

/**
 * How many jobs a week a band asks for.
 *
 * Composed rather than looked up, because there is no per-band table any more:
 * `minutesAWeekForBand` is what a band comes to in the figure the planner
 * reads, and `weeklyReleaseCap` reads that figure off one curve whose anchors
 * are the retired table's own five counts. So every number this file states is
 * the number it stated before the answer became a free one.
 *
 * @param band - One of the five the catalogue declares.
 * @returns Jobs a week.
 */
function capFor(band: WeeklyTimeBudget): number {
  const minutesAWeek = minutesAWeekForBand(band);
  if (minutesAWeek === null) throw new Error(`${band} comes to no figure at all.`);
  return weeklyReleaseCap(minutesAWeek);
}

/**
 * One radish bed with four growing plantings at four stages, which is the garden
 * that produces more candidates than any cap will pass.
 *
 * The same fixture the volume cap tests use, for the same reason: a garden that
 * generates three candidates could not tell a cap of two from a cap of ten.
 *
 * **Every plant is already growing, and that is load bearing.** The budget is
 * only a claim about work the cap may withhold, and
 * `WITHHOLDING_COST_BY_FAMILY` says a sowing is not that work. A `planned`
 * planting in this bed would put a sowing and the seed job that funds it outside
 * the budget entirely, so the fixture would measure the exemption rather than
 * the band.
 *
 * @param overrides - The budget, and how much of it has already been spent.
 * @returns How many tasks were released, and why each drop happened.
 */
async function releasedFrom(overrides: {
  readonly timeBudget: WeeklyTimeBudget | null;
  readonly releasedThisWeek: number;
}): Promise<{
  readonly released: number;
  readonly candidates: number;
  readonly reasons: string[];
}> {
  const context = await contextAt(
    '2027-04-15',
    [
      planting({ id: 'p1', crop_slug: 'radish', status: 'active', current_stage_key: 'harvest' }),
      planting({ id: 'p2', crop_slug: 'radish', status: 'active', current_stage_key: 'seedling' }),
      planting({
        id: 'p3',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'germinated',
      }),
      planting({
        id: 'p4',
        crop_slug: 'radish',
        status: 'active',
        current_stage_key: 'vegetative',
      }),
    ],
    {
      minutesAWeek: minutesAWeekForBand(overrides.timeBudget),
      releasedThisWeek: overrides.releasedThisWeek,
    },
  );
  const { candidates } = generateCandidates(context);
  const { validated, judged } = validateCandidates(context, candidates);
  return {
    released: validated.length,
    candidates: candidates.length,
    reasons: judged.flatMap((row) => (row.reason === null ? [] : [row.reason])),
  };
}

describe('the weekly time budget', () => {
  it('hands the ten minute gardener fewer jobs than the same garden gets with no budget', async () => {
    const budgeted = await releasedFrom({ timeBudget: 'ten_minutes', releasedThisWeek: 0 });
    const unbudgeted = await releasedFrom({ timeBudget: null, releasedThisWeek: 0 });

    expect(budgeted.released).toBe(capFor('ten_minutes'));
    expect(unbudgeted.released).toBe(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    expect(budgeted.released).toBeLessThan(unbudgeted.released);
  });

  it('separates a low, a middle and the top band once part of the week is already spent', async () => {
    // Four jobs in already. That is inside the thirty minute band and well
    // inside the top one, so thirty minutes has a job left and the top band has
    // room for everything the day cap will pass. The lowest band is already
    // over. Three of the five bands, because what this measures is what a week
    // already spent does to a band rather than what each band releases; that
    // second question is `every-weekly-band-binds.test.ts`, which sweeps all
    // five.
    const spent = capFor('thirty_minutes') - 1;

    const low = await releasedFrom({ timeBudget: 'ten_minutes', releasedThisWeek: spent });
    const middle = await releasedFrom({ timeBudget: 'thirty_minutes', releasedThisWeek: spent });
    const high = await releasedFrom({ timeBudget: 'hour_plus', releasedThisWeek: spent });

    expect(low.released).toBe(0);
    expect(middle.released).toBe(capFor('thirty_minutes') - spent);
    expect(high.released).toBe(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    expect(low.released).toBeLessThan(middle.released);
    expect(middle.released).toBeLessThan(high.released);
  });

  it('says the gardener asked for it, rather than blaming a cap they never saw', async () => {
    const { reasons } = await releasedFrom({ timeBudget: 'ten_minutes', releasedThisWeek: 0 });
    const budgetReason = reasons.find((reason) => reason.includes('jobs a week'));

    expect(budgetReason).toContain(`asked for ${String(capFor('ten_minutes'))} jobs a week`);
  });

  it('spends what is left on the most urgent job, not the first one generated', async () => {
    // One job left in the week, and a frost in the forecast. A frost protection
    // is the highest urgency the engine has, so it is what the last job goes on.
    const context = await contextAt(
      '2027-04-15',
      [
        planting({
          id: 'p1',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'harvest',
        }),
        planting({
          id: 'p2',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'seedling',
        }),
        planting({
          id: 'p3',
          crop_slug: 'basil',
          status: 'active',
          current_stage_key: 'vegetative',
        }),
      ],
      {
        forecast: forecastFrom(APRIL_DATES, [
          { frost_probability: 1, frost_band: 'high', temperature_min_c: -2 },
        ]),
        minutesAWeek: minutesAWeekForBand('ten_minutes'),
        releasedThisWeek: capFor('ten_minutes') - 1,
      },
    );
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(validated).toHaveLength(1);
    expect(validated[0]?.family).toBe('frost.protect');
  });

  it('changes how many jobs are offered and never which jobs exist', async () => {
    const low = await releasedFrom({ timeBudget: 'ten_minutes', releasedThisWeek: 0 });
    const high = await releasedFrom({ timeBudget: 'hour_plus', releasedThisWeek: 0 });

    expect(low.candidates).toBe(high.candidates);
    expect(low.released).toBeLessThan(high.released);
  });
});
