import { describe, expect, it } from 'vitest';

import type { SignOutOutcome } from '../sign-out';
import { SIGN_IN_STAYED } from './copy';
import { UNKNOWN_REASON, performRemoval, type RemovalSteps } from './write';

/**
 * What the account is told, and in which order.
 *
 * Three rules carry the whole file. Nothing here touches the season, so a write
 * that did not happen leaves the garden exactly as it was and the failure card
 * in front of the gardener is telling the truth. The account is purged before
 * the sign-in identity is deleted and both before the session is ended, because
 * each of those orders is the only one that leaves nothing behind. And a
 * deletion that got half way says so rather than reporting a deletion.
 */

const ON = '2026-08-24T09:00:00.000Z';
const SIGNED_OUT: SignOutOutcome = { kind: 'signed-out', note: null };

/** A record of which call was made, in order, with what. */
interface Made {
  readonly calls: string[];
}

/** Steps that record every call and answer that each one worked. */
function stepsThatWork(made: Made, refuse: string | null = null): RemovalSteps {
  const answer = { error: refuse === null ? null : { message: refuse } };
  return {
    purgeAccount: () => {
      made.calls.push('purge');
      return Promise.resolve(answer);
    },
    deleteIdentity: () => {
      made.calls.push('identity');
      return Promise.resolve(answer);
    },
    archiveSpace: (spaceId) => {
      made.calls.push(`space ${spaceId}`);
      return Promise.resolve(answer);
    },
    archiveContainer: (containerId, on) => {
      made.calls.push(`container ${containerId} ${on}`);
      return Promise.resolve(answer);
    },
    removePlanting: (plantingId, on) => {
      made.calls.push(`planting ${plantingId} ${on}`);
      return Promise.resolve(answer);
    },
    endSession: () => {
      made.calls.push('sign out');
      return Promise.resolve(SIGNED_OUT);
    },
    forgetGardener: () => {
      made.calls.push('forget');
      return Promise.resolve(undefined);
    },
  };
}

/** The whole account act, in the order the four calls have to happen in. */
const THE_WHOLE_ACT = ['purge', 'identity', 'sign out', 'forget'];

describe('each of the four callers', () => {
  it('makes one call, and only its own', async () => {
    for (const [removal, expected] of [
      [{ kind: 'account' }, THE_WHOLE_ACT],
      [{ kind: 'space', spaceId: 'back-beds' }, ['space back-beds']],
      [{ kind: 'container', spaceId: 'back-beds', containerId: 'pot' }, [`container pot ${ON}`]],
      [{ kind: 'planting', spaceId: 'back-beds', plantingId: 'basil' }, [`planting basil ${ON}`]],
    ] as const) {
      const made: Made = { calls: [] };
      const outcome = await performRemoval(stepsThatWork(made), removal, ON);
      expect(outcome).toStrictEqual({ kind: 'removed', note: null });
      expect(made.calls).toStrictEqual(expected);
    }
  });
});

describe('deleting the account', () => {
  it('purges, then takes the sign-in, then ends the session, never another way round', async () => {
    const made: Made = { calls: [] };
    await performRemoval(stepsThatWork(made), { kind: 'account' }, ON);
    expect(made.calls).toStrictEqual(THE_WHOLE_ACT);
  });

  it('leaves the gardener signed in with everything they had when the purge is refused', async () => {
    // The failure card in front of them says the account is still here, and it
    // has to be true: a sign-out here would put them on the sign-in screen with
    // an account that was never deleted, and an identity deleted here would
    // leave a garden nobody can ever reach or delete.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made, 'permission denied'),
      { kind: 'account' },
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: 'permission denied' });
    expect(made.calls).toStrictEqual(['purge']);
  });

  it('finishes the act where the sign-in stayed, and says so rather than reporting a clean deletion', async () => {
    // The captain's ruling of 25 August 2026 is that a deletion leaves nothing,
    // the sign-in identity included, so this is not reported as a clean one. It
    // is still finished: by this point the account has gone, so the session
    // belongs to nobody and leaving it standing would put the gardener in front
    // of a control that cannot work. What is left over travels as a note.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      deleteIdentity: () => {
        made.calls.push('identity');
        return Promise.resolve({ error: { message: 'The platform kept it.' } });
      },
    };

    const outcome = await performRemoval(steps, { kind: 'account' }, ON);

    expect(outcome).toStrictEqual({
      kind: 'removed',
      note: { sentence: SIGN_IN_STAYED, reason: 'The platform kept it.' },
    });
    expect(made.calls).toStrictEqual(THE_WHOLE_ACT);
  });

  it('is removed even where the sign-out afterwards had something to report', async () => {
    // By then the account and the identity are gone, so there is nothing left to
    // press and nothing to retry. What that sign-out reports is a note about
    // this handset.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: () => {
        made.calls.push('sign out');
        return Promise.resolve({ kind: 'signed-out', note: 'The Google account stayed.' });
      },
    };
    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      note: null,
    });
  });

  it('lets this handset go even where the session itself refused', async () => {
    // This is where deleting an account parts from signing out. A sign-out that
    // could not end the session leaves the device alone, because the gardener is
    // still signed in and it is still their garden. Here the account behind that
    // session has gone, so what is left on the phone is a garden whose owner no
    // longer exists, and the next person to sign in would be shown it.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: () => {
        made.calls.push('sign out');
        return Promise.resolve({ kind: 'failed', message: 'That token names nobody.' });
      },
    };

    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      note: null,
    });
    expect(made.calls).toStrictEqual(THE_WHOLE_ACT);
  });
});

describe('a write that did not happen', () => {
  it('reports what the account said, whichever of the two ways it said it', async () => {
    // Supabase resolves to `{ error }` when the database refuses and throws when
    // it cannot be reached at all, and both are the same answer here: nothing
    // was deleted.
    const made: Made = { calls: [] };
    const refused = await performRemoval(
      stepsThatWork(made, 'that is not yours'),
      { kind: 'space', spaceId: 'back-beds' },
      ON,
    );
    expect(refused).toStrictEqual({ kind: 'failed', reason: 'that is not yours' });

    const thrown = await performRemoval(
      {
        ...stepsThatWork(made),
        archiveSpace: () => Promise.reject(new Error('Network request failed')),
      },
      { kind: 'space', spaceId: 'back-beds' },
      ON,
    );
    expect(thrown).toStrictEqual({ kind: 'failed', reason: 'Network request failed' });
  });

  it('notes the sign-in stayed even where the engine could not be reached at all', async () => {
    // The same two ways of failing, on the call that has to say something
    // different: an engine that threw took no identity away, and the account it
    // was asked about has already gone.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      {
        ...stepsThatWork(made),
        deleteIdentity: () => Promise.reject(new Error('Network request failed')),
      },
      { kind: 'account' },
      ON,
    );
    expect(outcome).toStrictEqual({
      kind: 'removed',
      note: { sentence: SIGN_IN_STAYED, reason: 'Network request failed' },
    });
    expect(made.calls).toStrictEqual(['purge', 'sign out', 'forget']);
  });

  it('has something to write in the log even where the client threw a bare value', async () => {
    // No code reaches the surface, so this is never drawn. It is what stops the
    // log holding nothing at all on the one act that cannot be undone.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a client really can reject with a bare value, and that is the case under test
      { ...stepsThatWork(made), purgeAccount: () => Promise.reject('nope') },
      { kind: 'account' },
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: UNKNOWN_REASON });
    expect(made.calls).toStrictEqual([]);
  });
});
