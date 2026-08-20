import { TASK_VOLUME_CAPS, type TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { generateCandidates } from './generate.js';
import { acquireRuleId, fundsJob } from './supply.js';
import { validateCandidates } from './validate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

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
  it('hands a three crop garden its first sowing and both trips that pay for it', async () => {
    const context = await firstMorning(3);
    expect(releasedOn(context).map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-beetroot',
      'sow.direct.open_window/p-radish',
    ]);
  });

  it('releases no sowing it refused the seed for, whatever the gardener picked', async () => {
    for (const count of [1, 2, 3]) {
      expect(unfunded(await firstMorning(count))).toEqual([]);
    }
  });

  it('gives a two crop garden the same first day, because the cap is three either way', async () => {
    const context = await firstMorning(2);
    expect(releasedOn(context).map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-beetroot',
      'sow.direct.open_window/p-radish',
    ]);
  });

  it('hands a one crop garden the whole of its day', async () => {
    const context = await firstMorning(1);
    expect(releasedOn(context).map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-radish',
      'sow.direct.open_window/p-radish',
    ]);
  });

  it('keeps the day inside the cap it always had', async () => {
    for (const count of [1, 2, 3]) {
      const released = releasedOn(await firstMorning(count));
      expect(released.length).toBeLessThanOrEqual(TASK_VOLUME_CAPS.maxReleasedPerSpacePerDay);
    }
  });

  it('spends a ten minute week on the trips before the job they pay for', async () => {
    const context = await firstMorning(3);
    const released = releasedOn({ ...context, timeBudget: 'ten_minutes' });
    expect(released.map(label)).toEqual([
      'acquire.seed/p-radish',
      'acquire.growing_medium/p-beetroot',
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
