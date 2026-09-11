import { describe, expect, it } from 'vitest';

import { THE_TIGHTEST_WEEK, contextAt, planting } from './fixtures.test-helper.js';
import { generateCandidates } from './generate.js';
import { validateCandidates } from './validate.js';

/**
 * A bed the gardener has rested, and the two halves of what that means.
 *
 * The captain's decision of 24 August 2026 states both in one sentence: "a
 * paused space generates nothing and spends none of the weekly time budget."
 * `garden-paused-space.html` argues the second follows from the first rather
 * than being enforced beside it, because the weekly count counts what was
 * released and a bed proposing nothing has nothing to release.
 *
 * The bed here is the one the fixtures already grow radish in on 15 April,
 * which is a day the generator has plenty to say about. That matters: a test on
 * a quiet day would pass with the gate taken out.
 */
describe('a bed at rest', () => {
  /** A bed with real work on it, so the silence below means something. */
  async function busyDay(): Promise<ReturnType<typeof generateCandidates>> {
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p-radish', crop_slug: 'radish' }),
      planting({ id: 'p-lettuce', crop_slug: 'lettuce' }),
    ]);
    return generateCandidates(context);
  }

  it('has work on it while it is being tended', async () => {
    const { candidates } = await busyDay();
    expect(candidates.length).toBeGreaterThan(0);
  });

  it('proposes nothing at all once it is resting', async () => {
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p-radish', crop_slug: 'radish' }),
      planting({ id: 'p-lettuce', crop_slug: 'lettuce' }),
    ]);
    const resting = {
      ...context,
      space: { ...context.space, resting_since: '2027-04-02' },
    };
    expect(generateCandidates(resting).candidates).toEqual([]);
  });

  it('files no held reason either, because nothing was considered', async () => {
    const context = await contextAt('2027-04-15', [
      planting({ id: 'p-radish', crop_slug: 'radish' }),
    ]);
    const tended = generateCandidates(context);
    expect(tended.held.length).toBeGreaterThan(0);
    const resting = generateCandidates({
      ...context,
      space: { ...context.space, resting_since: '2027-04-02' },
    });
    expect(resting.held).toEqual([]);
  });

  /**
   * The budget half, measured rather than reasoned about.
   *
   * `rejectForVolume` is the one gate that reads the weekly budget, and it
   * counts what a gardener has already been released across every space they
   * own. A resting bed releases nothing, so it adds nothing to that count and
   * the beds still being tended keep the whole week.
   */
  it('releases nothing, so it spends none of the week', async () => {
    const context = await contextAt(
      '2027-04-15',
      [planting({ id: 'p-radish', crop_slug: 'radish' })],
      { minutesAWeek: THE_TIGHTEST_WEEK },
    );
    const resting = {
      ...context,
      space: { ...context.space, resting_since: '2027-04-02' },
    };
    const generated = generateCandidates(resting);
    const validated = validateCandidates(resting, generated.candidates);
    expect(validated.validated).toEqual([]);
    expect(validated.judged).toEqual([]);
  });
});
