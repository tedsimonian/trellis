import {
  REPEAT_BY_FAMILY,
  TASK_FAMILY_VALUES,
  parseIsoDate,
  type Planting,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { GenerationContext } from './context.js';
import { THE_TIGHTEST_WEEK, contextAt, planting } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { oneTimeJobIsDone, plantingAfterOneTimeJob } from './once.js';
import { validateCandidates } from './validate.js';

/**
 * A job that only ever happens once, and the record that keeps it done.
 *
 * The fault this covers was measured on 21 August 2026 over the committed 245
 * day recording: a cherry tomato walked alone outdoors was handed twenty-six
 * staking cards, one every seven days from the day it was tall enough until the
 * season ended, and the scripted gardener answered every one of them Done.
 * `ruleSupport` fires on the stage and there was nothing an answer could write
 * that the rule would read.
 *
 * The dates are the crop record's own. A cherry tomato reaches `vegetative`
 * after it is planted out, and that is the first stage whose actions name
 * `support`.
 */

/** A day in the middle of the season, well after a tomato is standing outdoors. */
const MIDSUMMER = '2027-07-15';

/** The day the gardener says they drove the stake in. */
const THE_DAY_IT_WENT_IN = '2027-07-15';

/** A cherry tomato standing where its record asks for a stake. */
function stakeableTomato(overrides: Partial<Planting> = {}): Planting {
  return planting({
    id: 'p-tomato',
    crop_slug: 'cherry-tomato',
    status: 'active',
    current_stage_key: 'vegetative',
    stage_entered_on: '2027-06-20',
    started_on: '2027-04-01',
    ...overrides,
  });
}

/** Every candidate of one family a pass released, which is generation and validation. */
function released(context: GenerationContext, family: string): readonly TaskCandidate[] {
  const { candidates } = generateCandidates(context);
  return validateCandidates(context, candidates).validated.filter((one) => one.family === family);
}

describe('the table a new task family has to answer', () => {
  it('covers every family in the catalogue, so none can be added without an answer', () => {
    expect(Object.keys(REPEAT_BY_FAMILY).sort()).toStrictEqual([...TASK_FAMILY_VALUES].sort());
  });

  it('names staking and thinning as the two acts nothing else records', () => {
    expect(REPEAT_BY_FAMILY.support).toBe('once_per_planting');
    expect(REPEAT_BY_FAMILY.thin).toBe('once_per_planting');
  });

  it('leaves the acquisition family to its own supply marks', () => {
    // One plant can want a seed and a fill on the same morning, which is two
    // jobs under one family, so the family is the wrong grain to settle it at.
    expect(REPEAT_BY_FAMILY.acquire).toBe('once_and_already_settled');
  });
});

describe('what the plant records about a finished job', () => {
  it('records nothing at all for a job that repeats', () => {
    const plant = stakeableTomato();
    const watered = plantingAfterOneTimeJob(plant, 'water.outdoor.dry_spell', THE_DAY_IT_WENT_IN);
    // The same plant back rather than a copy carrying an empty list, because a
    // repeating job settles nothing and a caller folds every answer through here
    // without asking first.
    expect(watered).toBe(plant);
    expect(watered.jobs_done).toStrictEqual([]);
  });

  it('records the day a one-time job happened', () => {
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    expect(staked.jobs_done).toStrictEqual([
      { template_id: 'support.stake', on: THE_DAY_IT_WENT_IN },
    ]);
  });

  it('keeps the first day when the same answer arrives twice', () => {
    // A replayed answer log must not move a fact the garden already carries.
    const once = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    const twice = plantingAfterOneTimeJob(once, 'support.stake', '2027-08-01');
    expect(twice).toBe(once);
  });

  it('reads back as done for the family and not only for the template', () => {
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    expect(oneTimeJobIsDone(staked, 'support')).toBe(true);
    expect(oneTimeJobIsDone(staked, 'thin')).toBe(false);
  });

  it('says nothing is done for a repeating family, whatever the plant carries', () => {
    // The guard that keeps a stray record from silencing a job that has to come
    // back. Only `once_per_planting` is read here.
    const odd = {
      ...stakeableTomato(),
      jobs_done: [{ template_id: 'water.outdoor.dry_spell', on: THE_DAY_IT_WENT_IN }],
    };
    expect(oneTimeJobIsDone(odd, 'water.outdoor')).toBe(false);
  });

  it('offers the job again when the template it was recorded under has left the catalogue', () => {
    // A record written in an earlier season under a template since renamed is a
    // job nobody can name any more, so the rule offers it rather than the pass
    // ending on it.
    const stale = {
      ...stakeableTomato(),
      jobs_done: [{ template_id: 'support.gone', on: THE_DAY_IT_WENT_IN }],
    };
    expect(oneTimeJobIsDone(stale, 'support')).toBe(false);
  });
});

describe('a stake the gardener has already put in', () => {
  it('is asked for once while nobody has said anything', async () => {
    const context = await contextAt(MIDSUMMER, [stakeableTomato()]);
    expect(released(context, 'support')).toHaveLength(1);
  });

  it('is never asked for again once the gardener says it is in', async () => {
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    const context = await contextAt(MIDSUMMER, [staked]);
    expect(released(context, 'support')).toStrictEqual([]);
  });

  it('leaves the watering alone, because a watering is a new job every time', async () => {
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    const before = await contextAt(MIDSUMMER, [stakeableTomato()]);
    const after = await contextAt(MIDSUMMER, [staked]);
    expect(released(after, 'water.outdoor')).toHaveLength(released(before, 'water.outdoor').length);
  });

  it('is refused in words that say it is settled rather than withheld', async () => {
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    const context = await contextAt(MIDSUMMER, [staked]);
    const { candidates } = generateCandidates(context);
    const { judged } = validateCandidates(context, candidates);
    const support = judged.find((one) => one.candidate.family === 'support');
    expect(support?.status).toBe('rejected');
    expect(support?.reason).toContain('only happens once');
  });

  it('spends no place in the gardener’s week on the way past', async () => {
    // The refusal runs before the volume cap on purpose: a settled job is not a
    // withheld one, and it must not push a real job off the day.
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    const context = await contextAt(MIDSUMMER, [staked], { minutesAWeek: THE_TIGHTEST_WEEK });
    const { candidates } = generateCandidates(context);
    const { judged } = validateCandidates(context, candidates);
    const support = judged.find((one) => one.candidate.family === 'support');
    expect(support?.reason).not.toContain('jobs a week');
  });

  it('says nothing about the plant beside it', async () => {
    // The record sits on the planting, so one staked tomato settles nothing
    // about the second one in the same bed. Read off the judgement rather than
    // off what was released, because the per-day cap binds on a bed carrying two
    // tomatoes and would refuse the second job for a reason of its own.
    const staked = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', THE_DAY_IT_WENT_IN);
    const context = await contextAt(MIDSUMMER, [staked, stakeableTomato({ id: 'p-tomato-2' })]);
    const { candidates } = generateCandidates(context);
    const { judged } = validateCandidates(context, candidates);
    const settled = judged.filter((one) => one.reason?.includes('only happens once') === true);
    expect(settled.map((one) => one.candidate.planting_id)).toStrictEqual(['p-tomato']);
  });
});

describe('the day the record carries', () => {
  it('is the day the work happened and not the day it was heard', () => {
    // A job answered after its window closed carries the day the gardener says
    // they did it, which is the same rule every other completion keeps.
    const late = plantingAfterOneTimeJob(stakeableTomato(), 'support.stake', '2027-07-02');
    expect(late.jobs_done[0]?.on).toBe('2027-07-02');
    expect(parseIsoDate('2027-07-02').getTime()).toBeLessThan(parseIsoDate(MIDSUMMER).getTime());
  });
});
