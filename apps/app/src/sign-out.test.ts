import { describe, expect, it } from 'vitest';

import {
  ACCOUNT_STILL_CACHED,
  STILL_SIGNED_IN,
  performSignOut,
  type EndSessionCall,
  type ForgetAccountCall,
} from './sign-out';

/**
 * A Supabase sign-out that resolves the way the real client does.
 *
 * @param error - What the server refused with, or null when it did not.
 * @returns The call, and how many times it ran.
 */
function endsWith(error: { message: string } | null): {
  readonly call: EndSessionCall;
  ran: () => number;
} {
  let calls = 0;
  return {
    call: () => {
      calls += 1;
      return Promise.resolve({ error });
    },
    ran: () => calls,
  };
}

/**
 * A call that rejects with whatever it was given.
 *
 * Written as an async throw rather than `Promise.reject`, because half these
 * tests are about what happens when something that is not an `Error` comes back
 * out of a native module, and `Promise.reject` may only carry an `Error`.
 *
 * @param thrown - What it throws.
 * @returns The call.
 */
function rejectsWith(thrown: unknown): () => Promise<never> {
  return async () => {
    await Promise.resolve();
    throw thrown;
  };
}

/**
 * A Supabase sign-out that cannot reach the server at all.
 *
 * @param thrown - What it throws.
 * @returns The call.
 */
function endsThrowing(thrown: unknown): EndSessionCall {
  return rejectsWith(thrown);
}

/**
 * The Google half, which reports failure only by throwing.
 *
 * @param thrown - What it throws, or null when it succeeds.
 * @returns The call, and how many times it ran.
 */
function forgets(thrown: unknown = null): {
  readonly call: ForgetAccountCall;
  ran: () => number;
} {
  let calls = 0;
  return {
    call: async () => {
      calls += 1;
      return thrown === null ? null : await rejectsWith(thrown)();
    },
    ran: () => calls,
  };
}

describe('performSignOut', () => {
  it('signs the gardener out when both halves succeed', async () => {
    const session = endsWith(null);
    const account = forgets();

    const outcome = await performSignOut(session.call, account.call);

    expect(outcome).toStrictEqual({ kind: 'signed-out', note: null });
    expect(session.ran()).toBe(1);
    expect(account.ran()).toBe(1);
  });

  it('reports the words the server used when Supabase refuses', async () => {
    const account = forgets();

    const outcome = await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      account.call,
    );

    // The resolved `{ error }` is the failure path that used to be discarded
    // entirely, so the gardener saw a button that greyed out and did nothing.
    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Session already revoked' });
  });

  it('clears the cached Google account even when Supabase refuses', async () => {
    const account = forgets();

    await performSignOut(endsWith({ message: 'Session already revoked' }).call, account.call);

    expect(account.ran()).toBe(1);
  });

  it('reports the thrown message when Supabase cannot be reached', async () => {
    const account = forgets();

    const outcome = await performSignOut(
      endsThrowing(new Error('Network request failed')),
      account.call,
    );

    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Network request failed' });
  });

  it('clears the cached Google account even when Supabase throws', async () => {
    const account = forgets();

    await performSignOut(endsThrowing(new Error('Network request failed')), account.call);

    // The defect this whole shape exists to prevent: a throw on the first half
    // used to skip the second, leaving the session gone and the account still
    // cached, so the next sign-in silently reused it.
    expect(account.ran()).toBe(1);
  });

  it('says what is still true when Supabase throws a non-error', async () => {
    const outcome = await performSignOut(endsThrowing('nope'), forgets().call);

    // The sentence `component-sign-out.html` draws under the heading: two facts
    // and no code. The heading is the screen's, so this is only the reason.
    expect(outcome).toStrictEqual({ kind: 'failed', message: STILL_SIGNED_IN });
  });

  it('carries a Google failure as a note, because the gardener is signed out anyway', async () => {
    const outcome = await performSignOut(
      endsWith(null).call,
      forgets(new Error('Play Services unavailable')).call,
    );

    // Not a failure. The session ended, so there is nothing on the screen to
    // press and nothing the gardener can do about it; the one thing worth
    // saying is which account this phone still holds. Reporting it as a failure
    // is what put "I signed you out, but..." over a control offering to sign
    // them out again.
    expect(outcome).toStrictEqual({
      kind: 'signed-out',
      note: ACCOUNT_STILL_CACHED,
    });
  });

  it('says the same thing whatever Google threw, because there is nothing to act on', async () => {
    const outcome = await performSignOut(endsWith(null).call, forgets('nope').call);

    expect(outcome).toStrictEqual({ kind: 'signed-out', note: ACCOUNT_STILL_CACHED });
  });

  it('carries only the session failure when both halves fail', async () => {
    const outcome = await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      forgets(new Error('Play Services unavailable')).call,
    );

    // The gardener is still signed in, so what Google remembers is not yet the
    // point: the session is the one thing they can act on.
    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Session already revoked' });
  });
});
