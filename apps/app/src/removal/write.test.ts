import { describe, expect, it } from 'vitest';

import type { SignOutOutcome } from '../sign-out';
import { UNKNOWN_REASON, performRemoval, type RemovalSteps } from './write';

/**
 * What the account is told, and in which order.
 *
 * Two rules carry the whole file. Nothing here touches the season, so a write
 * that did not happen leaves the garden exactly as it was and the failure card
 * in front of the gardener is telling the truth. And the account is purged
 * before the session is ended, never after, because signing a gardener out first
 * would land them on the sign-in screen with an account that is still there and
 * nothing on any surface to say so.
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
  };
}

describe('each of the four callers', () => {
  it('makes one call, and only its own', async () => {
    for (const [removal, expected] of [
      [{ kind: 'account' }, ['purge', 'sign out']],
      [{ kind: 'space', spaceId: 'back-beds' }, ['space back-beds']],
      [{ kind: 'container', spaceId: 'back-beds', containerId: 'pot' }, [`container pot ${ON}`]],
      [{ kind: 'planting', spaceId: 'back-beds', plantingId: 'basil' }, [`planting basil ${ON}`]],
    ] as const) {
      const made: Made = { calls: [] };
      const outcome = await performRemoval(stepsThatWork(made), removal, ON);
      expect(outcome).toStrictEqual({ kind: 'removed' });
      expect(made.calls).toStrictEqual(expected);
    }
  });
});

describe('deleting the account', () => {
  it('purges first and signs out second, never the other way round', async () => {
    const made: Made = { calls: [] };
    await performRemoval(stepsThatWork(made), { kind: 'account' }, ON);
    expect(made.calls).toStrictEqual(['purge', 'sign out']);
  });

  it('leaves the gardener signed in with everything they had when the purge is refused', async () => {
    // The failure card in front of them says the account is still here, and it
    // has to be true: a sign-out here would put them on the sign-in screen with
    // an account that was never deleted.
    const made: Made = { calls: [] };
    const outcome = await performRemoval(
      stepsThatWork(made, 'permission denied'),
      { kind: 'account' },
      ON,
    );
    expect(outcome).toStrictEqual({ kind: 'failed', reason: 'permission denied' });
    expect(made.calls).toStrictEqual(['purge']);
  });

  it('is removed even where the sign-out afterwards had something to report', async () => {
    // By then the account is gone, so there is nothing left to press and nothing
    // to retry. What that sign-out reports is a note about this handset.
    const made: Made = { calls: [] };
    const steps: RemovalSteps = {
      ...stepsThatWork(made),
      endSession: () => {
        made.calls.push('sign out');
        return Promise.resolve({ kind: 'signed-out', note: 'The Google account stayed.' });
      },
    };
    expect(await performRemoval(steps, { kind: 'account' }, ON)).toStrictEqual({ kind: 'removed' });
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
