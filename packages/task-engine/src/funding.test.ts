import { TASK_VOLUME_CAPS, WITHHOLDING_COST_BY_FAMILY, type TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { acquireRuleId, fundsJob } from './supply.js';
import { validateCandidates } from './validate.js';
import { THE_TIGHTEST_WEEK, contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * The day a gardener who joined mid-season is handed their first list.
 *
 * 15 June 2027 in Minneapolis, which is the walk of 20 August 2026. Radish,
 * beetroot and carrot all have a sowing window open on it, so the day carries
 * three sowings, three trips for seed and one for the fill of the bed: seven
 * jobs against a cap of three, and every one of the seven at urgency 3.
 */
const FIRST_DAY = '2027-06-15';

/** The seven days a forecast issued on the first morning covers. */
const JUNE_DATES: readonly string[] = [
  '2027-06-15',
  '2027-06-16',
  '2027-06-17',
  '2027-06-18',
  '2027-06-19',
  '2027-06-20',
  '2027-06-21',
];

/**
 * Midsummer weather, so the day is about the cap rather than about the ground
 * being too cold to sow into.
 */
const JUNE_WEATHER = { temperature_min_c: 14, temperature_max_c: 24, soil_temperature_c: 18 };

/** The three crops the walk picked, in the order onboarding offered them. */
const PICKED: readonly string[] = ['radish', 'beetroot', 'carrot'];

/** A new garden on its first morning, with the first `count` crops chosen. */
async function firstMorning(count: number): Promise<GenerationContext> {
  const plantings = PICKED.slice(0, count).map((slug) =>
    planting({ id: `p-${slug}`, crop_slug: slug, stage_entered_on: FIRST_DAY }),
  );
  return contextAt(FIRST_DAY, plantings, {
    forecast: forecastFrom(
      JUNE_DATES,
      JUNE_DATES.map(() => JUNE_WEATHER),
    ),
  });
}

/** What the day actually hands the gardener. */
function releasedOn(context: GenerationContext): readonly TaskCandidate[] {
  const { candidates } = generateCandidates(context);
  return validateCandidates(context, candidates).validated;
}

/** One candidate as `rule/planting`, which is how these tests read a day. */
function label(candidate: TaskCandidate): string {
  return `${candidate.rule_id}/${candidate.planting_id ?? '-'}`;
}

/** The one candidate a test names, or a failure that says which one was missing. */
function candidateNamed(candidates: readonly TaskCandidate[], name: string): TaskCandidate {
  const found = candidates.find((row) => label(row) === name);
  if (found === undefined) throw new Error(`The pass produced no ${name} candidate.`);
  return found;
}

/**
 * The labels of every candidate the volume cap may not withhold on this day.
 *
 * Read out of the same two facts the validator reads: the family's own answer in
 * `WITHHOLDING_COST_BY_FAMILY`, and a funder inheriting what it pays for.
 */
function unwithholdable(context: GenerationContext): ReadonlySet<string> {
  const { candidates } = generateCandidates(context);
  const costs = candidates.filter((one) => WITHHOLDING_COST_BY_FAMILY[one.family] === 'the_plant');
  const out = new Set(costs.map(label));
  for (const funder of candidates) {
    if (costs.some((job) => fundsJob(context.space, funder, job))) out.add(label(funder));
  }
  return out;
}

/**
 * Every job on the day whose funding was refused while it was let through.
 *
 * The promise the ordering makes, tested as the promise rather than as an
 * order: a job that spends something is never released on a day that refused
 * the trip to get it. Empty is the only passing answer.
 */
function unfunded(context: GenerationContext): readonly string[] {
  const { candidates } = generateCandidates(context);
  const { validated } = validateCandidates(context, candidates);
  const out = new Set(validated);
  return validated
    .filter((job) =>
      candidates.some((funder) => fundsJob(context.space, funder, job) && !out.has(funder)),
    )
    .map(label);
}

describe('a job that funds another job goes out first', () => {
  it('hands a three crop garden every sowing and every trip that pays for one', async () => {
    const context = await firstMorning(3);
    expect(releasedOn(context).map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-beetroot',
      'sow.direct.open_window/p-radish',
      'acquire.seed/p-beetroot',
      'sow.direct.open_window/p-beetroot',
      'acquire.seed/p-carrot',
      'sow.direct.open_window/p-carrot',
    ]);
  });

  it('releases no sowing it refused the seed for, whatever the gardener picked', async () => {
    for (const count of [1, 2, 3]) {
      expect(unfunded(await firstMorning(count))).toEqual([]);
    }
  });

  it('gives every crop the gardener picked a sowing, however many they picked', async () => {
    for (const count of [1, 2, 3]) {
      const sowings = releasedOn(await firstMorning(count)).filter((one) =>
        one.family.startsWith('sow.'),
      );
      expect(sowings).toHaveLength(count);
    }
  });

  it('hands a one crop garden the whole of its day', async () => {
    const context = await firstMorning(1);
    expect(releasedOn(context).map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-radish',
      'sow.direct.open_window/p-radish',
    ]);
  });

  it('spends nothing above the cap on work the cap is allowed to withhold', async () => {
    // The day may run past the per-day cap now, and only on the sowings and the
    // trips that pay for them. Everything else on it is still counted against
    // the same three, which is what makes the exemption a refusal to lose a
    // plant rather than a licence to fill the morning.
    for (const count of [1, 2, 3]) {
      const context = await firstMorning(count);
      const withholdable = releasedOn(context).filter(
        (one) => !unwithholdable(context).has(label(one)),
      );
      expect(withholdable.length).toBeLessThanOrEqual(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    }
  });

  it('gives a ten minute week every sowing, because a band is not a number of plants', async () => {
    // The narrowest band there is, and it still gets all three seeds into the
    // ground with the trips that pay for them. Onboarding step 4 promises how
    // many jobs a week, and the captain settled on 20 August 2026 that the
    // promise is kept by what the product asks for rather than by quietly
    // losing plants.
    const context = await firstMorning(3);
    const released = releasedOn({ ...context, minutesAWeek: THE_TIGHTEST_WEEK });
    expect(released.map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-beetroot',
      'sow.direct.open_window/p-radish',
      'acquire.seed/p-beetroot',
      'sow.direct.open_window/p-beetroot',
      'acquire.seed/p-carrot',
      'sow.direct.open_window/p-carrot',
    ]);
  });
});

describe('the morning after the sowing is answered', () => {
  it('has no seed job left to raise, which is why the first day carries it', async () => {
    const context = await firstMorning(1);
    const sown = {
      ...context,
      space: {
        ...context.space,
        plantings: context.space.plantings.map((row) => ({
          ...row,
          status: 'active' as const,
          started_on: FIRST_DAY,
        })),
      },
    };
    const { candidates } = generateCandidates(sown);
    expect(candidates.filter((row) => row.rule_id === acquireRuleId('seed'))).toEqual([]);
  });
});

describe('what an acquisition pays for', () => {
  it('pays for the sowing of a plant it speaks for', async () => {
    const context = await firstMorning(2);
    const { candidates } = generateCandidates(context);
    const seed = candidateNamed(candidates, 'acquire.seed/p-radish');
    const sowing = candidateNamed(candidates, 'sow.direct.open_window/p-radish');
    expect(fundsJob(context.space, seed, sowing)).toBe(true);
  });

  it('pays for nothing on another crop', async () => {
    const context = await firstMorning(2);
    const { candidates } = generateCandidates(context);
    const seed = candidateNamed(candidates, 'acquire.seed/p-radish');
    const other = candidateNamed(candidates, 'sow.direct.open_window/p-beetroot');
    expect(fundsJob(context.space, seed, other)).toBe(false);
  });

  it('does not let a stake pay for a sowing, because a sowing does not need one', async () => {
    const context = await firstMorning(1);
    const { candidates } = generateCandidates(context);
    const sowing = candidateNamed(candidates, 'sow.direct.open_window/p-radish');
    const stake = { rule_id: acquireRuleId('support'), planting_id: 'p-radish' };
    expect(fundsJob(context.space, stake, sowing)).toBe(false);
  });
});
