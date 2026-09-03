import { describe, expect, it } from 'vitest';

import type { SignOutOutcome } from '../sign-out';

import { SIGN_IN_STAYED } from './copy';
import { NO_ENGINE_ADDRESS, askToDeleteTheIdentity, type SendCall } from './identity-call';
import { performRemoval, type RemovalOutcome, type RemovalSteps } from './write';

/**
 * The failure the captain met on 3 September 2026, walked from the press.
 *
 * `EXPO_PUBLIC_ENGINE_URL` reached the build environments on 3 September 2026
 * and not before, and a value only reaches a handset through a build or an
 * update that reads its EAS environment, so every build installed before that
 * day carries no engine address at all. The identity call then answers without
 * a request ever leaving the phone, and it answers the same way however many
 * times it is asked.
 *
 * So this file is about what the act does next rather than about the address.
 * The purge landed: the garden, the diary and the profile have gone and none of
 * it comes back. Leaving the session standing and the device season on the
 * phone after that is a gardener signed in to an account that no longer exists,
 * looking at a control that cannot work.
 */

const ON = '2026-09-03T09:00:00.000Z';
const TOKEN = 'a-session';
const SIGNED_OUT: SignOutOutcome = { kind: 'signed-out', note: null };

/** The whole act, in the order the calls have to happen in. */
const THE_WHOLE_ACT = ['purge', 'identity', 'note', 'sign out', 'forget'];

/** What one press did: which calls were made, and what left the phone. */
interface Press {
  readonly calls: string[];
  readonly sent: string[];
  readonly outcome: RemovalOutcome;
  /** The sentence left for the sign-in screen, or null where none was. */
  readonly note: string | null;
}

/** Presses the act on a build that carries no engine address. */
async function pressed(): Promise<Press> {
  const calls: string[] = [];
  const sent: string[] = [];
  let note: string | null = null;
  const send: SendCall = (request) => {
    sent.push(request.url);
    return Promise.resolve({ status: 200, text: () => Promise.resolve('{"deleted":true}') });
  };
  const steps: RemovalSteps = {
    purgeAccount: () => {
      calls.push('purge');
      return Promise.resolve({ error: null });
    },
    deleteIdentity: () => {
      calls.push('identity');
      return askToDeleteTheIdentity(send, undefined, TOKEN);
    },
    archiveSpace: () => Promise.resolve({ error: null }),
    archiveContainer: () => Promise.resolve({ error: null }),
    removePlanting: () => Promise.resolve({ error: null }),
    leaveNote: (sentence) => {
      calls.push('note');
      note = sentence;
    },
    endSession: () => {
      calls.push('sign out');
      return Promise.resolve(SIGNED_OUT);
    },
    forgetGardener: () => {
      calls.push('forget');
      return Promise.resolve(undefined);
    },
  };
  const outcome = await performRemoval(steps, { kind: 'account' }, ON);
  return { calls, sent, outcome, note };
}

describe('a deletion on a build with no engine address', () => {
  it('never gets a request off the phone, which is what makes a second press pointless', async () => {
    const first = await pressed();
    const second = await pressed();
    expect(first.sent).toStrictEqual([]);
    expect(second.outcome).toStrictEqual(first.outcome);
  });

  it('finishes the act rather than leaving the gardener signed in to nothing', async () => {
    const { calls, outcome } = await pressed();
    expect(calls).toStrictEqual(THE_WHOLE_ACT);
    expect(outcome.kind).toBe('removed');
  });

  it('says what is still here, in the log, without asking for a press that cannot work', async () => {
    const { outcome } = await pressed();
    if (outcome.kind !== 'removed') throw new Error('The act did not finish.');
    expect(outcome.unfinished).toStrictEqual([NO_ENGINE_ADDRESS]);
  });

  it('leaves the sentence for the sign-in screen before the session ends', async () => {
    // Which is the whole of whether the gardener ever reads it. Ending the
    // session is what replaces the screen they are standing on with the sign-in
    // screen, and that screen takes whatever is waiting once, at mount.
    const { calls, note } = await pressed();
    expect(note).toBe(SIGN_IN_STAYED);
    expect(calls.indexOf('note')).toBeLessThan(calls.indexOf('sign out'));
  });
});
