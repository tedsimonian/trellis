import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { STILL_SIGNED_IN, type SignOutOutcome } from '../sign-out';

import { SIGN_OUT_NOT_ANSWERED, WRITE_TIMEOUT_MS, withinTheWaitBudget } from './budget';

/**
 * The bound on waiting, driven at the seam it is really spent at.
 *
 * Nothing on the road it is really spent on can be loaded outside Metro:
 * `google-auth.ts` builds the bounded call and reaches the Supabase client and
 * Play Services at import, `post-removal.ts` reaches the Expo manifest beside
 * them, and `navigation.tsx` is the whole navigator. So the two suites that
 * drive those surfaces wrap a stand-in of their own and prove the wrapper again
 * rather than the wiring, and nothing anywhere put the wrapper itself to the
 * three questions it exists to answer.
 * This is that file, with nothing behind it.
 *
 * Every claim is made through the exported function against what it answered.
 * Fake timers throughout, because the budget is a `setTimeout` rather than an
 * `AbortSignal.timeout`: that one is native and no fake clock reaches it, which
 * is the whole reason the bound is written as a race.
 */
describe('the wait budget on a sign-out', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers with the sign-out’s own outcome where it answered in time', async () => {
    const answered: SignOutOutcome = { kind: 'signed-out', note: null };

    const outcome = await withinTheWaitBudget(() => Promise.resolve(answered))();

    expect(outcome).toEqual(answered);
  });

  it('does not change the shape of an ordinary refusal', async () => {
    // A session that refused is a failure the gardener can put right, and it
    // comes back exactly as the sign-out reported it. The bound is a race and
    // never a reading of what it raced.
    const refused: SignOutOutcome = { kind: 'failed', message: STILL_SIGNED_IN };

    const outcome = await withinTheWaitBudget(() => Promise.resolve(refused))();

    expect(outcome).toEqual(refused);
  });

  it('clears the timer behind a call that answered rather than leaving it pending', async () => {
    // The losing half of a race is never collected on its own, so a budget that
    // did not clear its own timer would hold a handle open for the whole ten
    // seconds after every sign-out that worked.
    await withinTheWaitBudget(() =>
      Promise.resolve<SignOutOutcome>({ kind: 'signed-out', note: null }),
    )();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('answers once the budget has run out, and not a moment before', async () => {
    const answered: SignOutOutcome[] = [];
    const waiting = withinTheWaitBudget(() => new Promise<SignOutOutcome>(() => undefined))().then(
      (outcome) => {
        answered.push(outcome);
      },
    );

    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS - 1);
    expect(answered).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1);
    await waiting;

    expect(answered).toEqual([{ kind: 'failed', message: SIGN_OUT_NOT_ANSWERED }]);
  });
});
