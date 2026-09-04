import { describe, expect, it } from 'vitest';

import { DEVICE_KEYS, GARDENER_KEYS, forgetGardenerState } from './device-keys';
import type { LandingNote } from './sign-in/landing-note';
import {
  ACCOUNT_STILL_CACHED,
  STILL_SIGNED_IN,
  performSignOut,
  type EndSessionCall,
  type ForgetAccountCall,
  type ForgetGardenerCall,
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

/**
 * A phone holding every key the app writes, and the call that clears it.
 *
 * The store is seeded from the registry rather than from a list typed here, so a
 * key added later is in this test's device on the day it is added and this test
 * is what says whether it survived.
 *
 * @param refuses - A key the store will not remove, or null when it removes all.
 * @returns The call, what the phone still holds, and how many times it ran.
 */
function deviceHoldingEverything(refuses: string | null = null): {
  readonly call: ForgetGardenerCall;
  held: () => readonly string[];
  ran: () => number;
} {
  const held = new Set(DEVICE_KEYS.map((entry) => entry.key));
  let calls = 0;
  return {
    call: async () => {
      calls += 1;
      await forgetGardenerState(async (key) => {
        await Promise.resolve();
        if (key === refuses) throw new Error('Storage refused');
        held.delete(key);
      });
    },
    held: () => [...held],
    ran: () => calls,
  };
}

/**
 * The keys a sign-out is supposed to leave behind.
 *
 * Read off the registry rather than named here, so this test states the rule
 * (what belongs to the phone survives) instead of a list that has to be kept.
 *
 * @returns Every key owned by the handset.
 */
function handsetKeys(): readonly string[] {
  return DEVICE_KEYS.filter((entry) => entry.owner === 'handset').map((entry) => entry.key);
}

/** What happened, in order, across every call one sign-out made. */
interface Made {
  readonly calls: string[];
}

/**
 * The band the sign-in screen reads, recorded into the same log as the calls
 * around it.
 *
 * The claim these cases make is about *when* the sentence is left rather than
 * about what the store does with it afterwards, and only one log shared with the
 * other calls can say that, so the pair is recorded here and
 * `sign-in/landing-note.test.ts` holds the store's own rules.
 *
 * @param made - The log to record into.
 * @returns The two calls.
 */
function recording(made: Made): LandingNote {
  return {
    leave: (sentence: string) => {
      made.calls.push(`leave ${sentence}`);
    },
    takeBack: () => {
      made.calls.push('take back');
    },
  };
}

/** A band nothing reads, for the cases that are not about the sentence. */
const IGNORED: LandingNote = {
  leave: () => undefined,
  takeBack: () => undefined,
};

describe('performSignOut', () => {
  it('signs the gardener out when both halves succeed', async () => {
    const session = endsWith(null);
    const account = forgets();

    const outcome = await performSignOut(
      session.call,
      account.call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    expect(outcome).toStrictEqual({ kind: 'signed-out', note: null });
    expect(session.ran()).toBe(1);
    expect(account.ran()).toBe(1);
  });

  it('reports the words the server used when Supabase refuses', async () => {
    const account = forgets();

    const outcome = await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      account.call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    // The resolved `{ error }` is the failure path that used to be discarded
    // entirely, so the gardener saw a button that greyed out and did nothing.
    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Session already revoked' });
  });

  it('clears the cached Google account even when Supabase refuses', async () => {
    const account = forgets();

    await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      account.call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    expect(account.ran()).toBe(1);
  });

  it('reports the thrown message when Supabase cannot be reached', async () => {
    const account = forgets();

    const outcome = await performSignOut(
      endsThrowing(new Error('Network request failed')),
      account.call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Network request failed' });
  });

  it('clears the cached Google account even when Supabase throws', async () => {
    const account = forgets();

    await performSignOut(
      endsThrowing(new Error('Network request failed')),
      account.call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    // The defect this whole shape exists to prevent: a throw on the first half
    // used to skip the second, leaving the session gone and the account still
    // cached, so the next sign-in silently reused it.
    expect(account.ran()).toBe(1);
  });

  it('says what is still true when Supabase throws a non-error', async () => {
    const outcome = await performSignOut(
      endsThrowing('nope'),
      forgets().call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    // The sentence `component-sign-out.html` draws under the heading: two facts
    // and no code. The heading is the screen's, so this is only the reason.
    expect(outcome).toStrictEqual({ kind: 'failed', message: STILL_SIGNED_IN });
  });

  it('carries a Google failure as a note, because the gardener is signed out anyway', async () => {
    const outcome = await performSignOut(
      endsWith(null).call,
      forgets(new Error('Play Services unavailable')).call,
      deviceHoldingEverything().call,
      IGNORED,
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
    const outcome = await performSignOut(
      endsWith(null).call,
      forgets('nope').call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    expect(outcome).toStrictEqual({ kind: 'signed-out', note: ACCOUNT_STILL_CACHED });
  });

  it('carries only the session failure when both halves fail', async () => {
    const outcome = await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      forgets(new Error('Play Services unavailable')).call,
      deviceHoldingEverything().call,
      IGNORED,
    );

    // The gardener is still signed in, so what Google remembers is not yet the
    // point: the session is the one thing they can act on.
    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Session already revoked' });
  });

  it('leaves nothing of the gardener on the phone', async () => {
    const device = deviceHoldingEverything();

    const outcome = await performSignOut(endsWith(null).call, forgets().call, device.call, IGNORED);

    // The defect of the walkthrough of 2026-08-17: the session went, the Google
    // account went, and the gardener's season, answers, marks and outbox all
    // stayed. The next person to sign in on this handset was shown the last
    // person's garden and was never offered onboarding.
    expect(outcome.kind).toBe('signed-out');
    expect(device.ran()).toBe(1);
    expect(device.held()).toStrictEqual(handsetKeys());
  });

  it('keeps what belongs to the phone rather than to the gardener', async () => {
    const device = deviceHoldingEverything();

    await performSignOut(endsWith(null).call, forgets().call, device.call, IGNORED);

    // Not an incidental survivor. The theme is an override of this phone's own
    // behaviour, and the phone is the same phone whoever is holding it.
    expect(device.held()).not.toStrictEqual([]);
  });

  it('clears the gardener even when the cached Google account would not go', async () => {
    const device = deviceHoldingEverything();

    await performSignOut(
      endsWith(null).call,
      forgets(new Error('Play Services unavailable')).call,
      device.call,
      IGNORED,
    );

    // The session ended, so this is somebody else's phone from here on, whatever
    // Play Services still remembers.
    expect(device.held()).toStrictEqual(handsetKeys());
  });

  it('touches nothing when the session refused, because the gardener is still signed in', async () => {
    const device = deviceHoldingEverything();

    await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      forgets().call,
      device.call,
      IGNORED,
    );

    expect(device.ran()).toBe(0);
    expect(device.held()).toStrictEqual(DEVICE_KEYS.map((entry) => entry.key));
  });

  it('clears the keys beside one the store refuses', async () => {
    const [first] = GARDENER_KEYS;
    const device = deviceHoldingEverything(first);

    await performSignOut(endsWith(null).call, forgets().call, device.call, IGNORED);

    // A store that refuses one key must not strand the rest: the residue is then
    // bounded to that one key rather than being the whole garden.
    expect(device.held()).toStrictEqual([first, ...handsetKeys()]);
  });
});

describe('the sentence the sign-in screen reads', () => {
  it('is left before the session ends, because ending the session is what mounts that screen', async () => {
    // The defect this whole ordering answers. `supabase.auth.signOut` tells its
    // subscribers before it resolves, so the sign-in screen has mounted and has
    // already taken what was waiting by the time the call comes back; a sentence
    // recorded on the outcome afterwards therefore reached nobody on any run.
    const made: Made = { calls: [] };

    await performSignOut(
      () => {
        made.calls.push('end session');
        return Promise.resolve({ error: null });
      },
      () => {
        made.calls.push('forget account');
        return rejectsWith(new Error('Play Services unavailable'))();
      },
      deviceHoldingEverything().call,
      recording(made),
    );

    // And the account is cleared first, because what Google still remembers is
    // only known once that call has answered.
    expect(made.calls).toStrictEqual([
      'forget account',
      `leave ${ACCOUNT_STILL_CACHED}`,
      'end session',
    ]);
  });

  it('is taken back where the session refused, because no screen mounted to say it', async () => {
    const made: Made = { calls: [] };

    const outcome = await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      forgets(new Error('Play Services unavailable')).call,
      deviceHoldingEverything().call,
      recording(made),
    );

    // The gardener is still signed in on the screen they pressed from, and the
    // sentence would be false by the time anything read it: pressing again
    // clears the cached account before it tries the session.
    expect(outcome).toStrictEqual({ kind: 'failed', message: 'Session already revoked' });
    expect(made.calls).toStrictEqual([`leave ${ACCOUNT_STILL_CACHED}`, 'take back']);
  });

  it('is not left at all where there was nothing to say', async () => {
    const made: Made = { calls: [] };

    await performSignOut(
      endsWith(null).call,
      forgets().call,
      deviceHoldingEverything().call,
      recording(made),
    );

    expect(made.calls).toStrictEqual([]);
  });

  it('is taken back without naming a sentence, so the handle is the whole guard', async () => {
    const made: Made = { calls: [] };

    await performSignOut(
      endsWith({ message: 'Session already revoked' }).call,
      forgets().call,
      deviceHoldingEverything().call,
      recording(made),
    );

    // Nothing was left, so nothing is owed, and the call is made anyway. Which
    // sentence goes is not this act's question to answer: the handle knows
    // whether this run is holding the band, and `sign-in/landing-note.ts` says
    // why matching on the sentence itself could not tell two runs apart.
    expect(made.calls).toStrictEqual(['take back']);
  });
});
