import { describe, expect, it } from 'vitest';

import { ACCOUNT_STILL_CACHED, performSignOut } from '../sign-out';
import { SIGN_IN_STAYED } from './copy';
import {
  HANDSET_NOTE_NOT_SAID,
  UNKNOWN_REASON,
  performRemoval,
  type EndSessionCall,
  type RemovalSteps,
} from './write';

/**
 * What the account is told, and in which order.
 *
 * Three rules carry the whole file. Nothing here touches the season, so a write
 * that did not happen leaves the garden exactly as it was and the failure card
 * in front of the gardener is telling the truth. The account is purged before
 * the sign-in identity is deleted and both before the session is ended, because
 * each of those orders is the only one that leaves nothing behind. And a
 * deletion that got half way says so rather than reporting a deletion.
 *
 * **When the sentence is left is a claim of its own and it is made here.**
 * Ending the session replaces the screen the gardener is standing on, so a
 * sentence left after that call is a sentence nobody reads. Every case below
 * that leaves one reads it off the call order rather than off the returned
 * value, because the order is the whole of what makes it reachable.
 *
 * **The departure is one step and this act does not take it apart.** It was two
 * until 5 September 2026, and this file's own `forgetGardener` ran whatever the
 * session had answered; `a-sign-out-that-never-answers.test.ts` is where what
 * that cost is measured. So `departs` below is the real `performSignOut` rather
 * than a stub, and every `sign out` and `forget` in a call log here is that rule
 * making its own calls in its own order.
 */

const ON = '2026-08-24T09:00:00.000Z';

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
    leaveNote: (sentence) => {
      made.calls.push(`note ${sentence}`);
    },
    endSession: departs(made, null, false),
  };
}

/**
 * The whole departure, as the real rule with each of its calls recorded here.
 *
 * `performSignOut` rather than a stub, because this act hands the departure over
 * whole and every claim below is about where that rule's own calls fall in this
 * act's order: where the sentence about this handset is left, and whether the
 * gardener's device keys go. Only the rule that owns those can say. The four
 * arguments are the ones `google-auth.ts` really hands it, with the two that
 * reach a service and the one that reaches the device recorded here instead.
 *
 * @param made - The log to record into.
 * @param session - What the session refused with, or null where it released.
 * @param accountStaysCached - Whether Play Services kept this account, which is
 *        what gives the sign-out a sentence of its own to offer.
 * @returns The call this act's `endSession` is.
 */
function departs(
  made: Made,
  session: { readonly message: string } | null,
  accountStaysCached: boolean,
): EndSessionCall {
  return () =>
    performSignOut(
      () => {
        made.calls.push('sign out');
        return Promise.resolve({ error: session });
      },
      () =>
        accountStaysCached
          ? Promise.reject(new Error('Play Services unavailable'))
          : Promise.resolve(null),
      () => {
        made.calls.push('forget');
        return Promise.resolve(undefined);
      },
      {
        leave: (sentence: string) => {
          made.calls.push(`note ${sentence}`);
        },
        takeBack: () => {
          made.calls.push('took back');
        },
      },
    );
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
      expect(outcome).toStrictEqual({ kind: 'removed', unfinished: [] });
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

    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: ['The platform kept it.'] });
    // And the sentence is left before the session ends rather than after it,
    // which is the whole of whether the sign-in screen ever reads it: ending the
    // session is what mounts that screen, and it takes what is waiting once.
    expect(made.calls).toStrictEqual([
      'purge',
      'identity',
      `note ${SIGN_IN_STAYED}`,
      'sign out',
      'forget',
    ]);
  });

  it('is removed even where the sign-out afterwards had something to report', async () => {
    // By then the account and the identity are gone, so there is nothing left to
    // press and nothing to retry. What that sign-out reports is a note about
    // this handset.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: departs(made, null, true),
    };
    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: [],
    });
    // The sign-out leaves that sentence in front of its own session call, for
    // the reason this act leaves its own in front of the sign-out: the call that
    // ends the session is the call that mounts the screen which reads it.
    // Nothing is written to the log about it, because this act left nothing for
    // it to lose to.
    expect(made.calls).toStrictEqual([
      'purge',
      'identity',
      `note ${ACCOUNT_STILL_CACHED}`,
      'sign out',
      'forget',
    ]);
  });

  it('writes the handset note to the log where the sign-in identity outranked it', async () => {
    // Only one band is drawn and the sign-in identity is the graver of the two
    // facts, so the sentence about this handset loses. It is named for a
    // maintainer rather than dropped, because a sentence nobody sees and nobody
    // records is a sentence that was never written.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      deleteIdentity: () => {
        made.calls.push('identity');
        return Promise.resolve({ error: { message: 'The platform kept it.' } });
      },
      endSession: departs(made, null, true),
    };

    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: ['The platform kept it.', HANDSET_NOTE_NOT_SAID],
    });
    // Both are offered and both are offered before the session ends, which is
    // what makes the precedence a real question rather than a hypothetical one:
    // the band takes the first and `sign-in/landing-note.ts` refuses the second.
    expect(made.calls).toStrictEqual([
      'purge',
      'identity',
      `note ${SIGN_IN_STAYED}`,
      `note ${ACCOUNT_STILL_CACHED}`,
      'sign out',
      'forget',
    ]);
  });

  it('leaves this handset alone where the session itself refused', async () => {
    // This act does not decide that and no longer tries to. The session was not
    // released, so it is still reaching the gardener's own keys, and the rule is
    // `performSignOut`'s single one: nothing of the gardener's is let go of while
    // the session that reaches it is still held. It ran a `forgetGardener` of its
    // own here until 5 September 2026, on the reading that the account behind the
    // session has gone, and `a-sign-out-that-never-answers.test.ts` measures what
    // that cost on the case the reading is wrong about.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: departs(made, { message: 'That token names nobody.' }, false),
    };

    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: ['That token names nobody.'],
    });
    expect(made.calls).toStrictEqual(['purge', 'identity', 'sign out', 'took back']);
  });

  it('finishes the act where the departure threw', async () => {
    // The departure may not stop this. By the time it runs the purge has landed,
    // so a rejection thrown out of here would leave the confirmation screen drawn
    // as working for ever, with no way off it and an account that no longer
    // exists behind it.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: () => Promise.reject(new Error('The session client threw.')),
    };

    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: ['The session client threw.'],
    });
  });

  it('has something to write in the log where the session threw a bare value', async () => {
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a native module really can reject with a bare value, and that is the case under test
      endSession: () => Promise.reject('nope'),
    };

    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({
      kind: 'removed',
      unfinished: [UNKNOWN_REASON],
    });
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
    expect(outcome).toStrictEqual({ kind: 'removed', unfinished: ['Network request failed'] });
    expect(made.calls).toStrictEqual(['purge', `note ${SIGN_IN_STAYED}`, 'sign out', 'forget']);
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
