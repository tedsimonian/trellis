import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEVICE_KEYS, forgetGardenerState } from './device-keys';
import { SIGN_OUT_NOT_ANSWERED, WRITE_TIMEOUT_MS, withinTheWaitBudget } from './removal/budget';
import { performRemoval, type RemovalGarden, type RemovalSteps } from './removal/write';
import { clearLandingNote, openLandingNote, takeLandingNote } from './sign-in/landing-note';
import { ACCOUNT_STILL_CACHED, performSignOut, STILL_SIGNED_IN } from './sign-out';

/**
 * The hand-off out of the product, when the native sign-out never answers.
 *
 * The wait budget bounds how long an act stands still and cancels nothing, so
 * this is not a corner: the caller is released after ten seconds while the
 * sign-out underneath is still inside `supabase.auth.signOut`, and auth-js
 * 2.112.2 awaits `admin.signOut` before it removes the session, so the session on
 * this phone is live for as long as that round trip is. Both defects this file
 * holds were reached that way, and both were read on a handset before they were
 * written down here.
 *
 * The first is what the released act then did with the gardener's own device
 * keys. The second is what two acts released that way do to the one slot holding
 * the sentence the sign-in screen says.
 *
 * Fake timers throughout, because the budget is a `setTimeout`; `removal/budget.test.ts`
 * says why it is written as a race rather than as an `AbortSignal.timeout`.
 */

/** The day the act happened, as the instant every removal call is given. */
const A_DAY = '2026-09-05T09:00:00.000Z';

/**
 * The garden this act is standing in, which deleting an account never reads.
 *
 * The row that goes is the caller's own profile, read off the session, so no bed
 * is named to the account at all; the four steps that would name one refuse
 * below for the same reason the three writes do.
 */
const NO_GARDEN: RemovalGarden = { spaces: [], cellKey: '44.98,-93.26' };

/** What is left on a phone the gardener has really been let go of. */
const HANDSET_KEYS = DEVICE_KEYS.filter((entry) => entry.owner === 'handset').map(
  (entry) => entry.key,
);

/** Every key, in the order the registry declares them. */
const EVERY_KEY = DEVICE_KEYS.map((entry) => entry.key);

/**
 * A phone holding everything one gardener has told it.
 *
 * A map rather than `AsyncStorage`, driven through the real `forgetGardenerState`,
 * so what is asserted is the registry's own reading of which keys are the
 * gardener's rather than a list retyped here.
 *
 * @returns The store, holding every declared key.
 */
function aPhoneHoldingAGarden(): Map<string, string> {
  return new Map(EVERY_KEY.map((key) => [key, 'held']));
}

/** A departure that is still in flight, and the one call that lands it. */
interface AHangingDeparture {
  /** What this phone is holding, read after the act. */
  readonly phone: Map<string, string>;
  /** The calls the confirmation screen makes. */
  readonly steps: RemovalSteps;
  /** Lets the native sign-out answer at last, releasing the session. */
  readonly landTheSignOut: () => void;
}

/**
 * A deletion whose purge and identity call both landed, and whose sign-out hangs.
 *
 * The whole road is real: `performRemoval` over `performSignOut` over the wait
 * budget, with only the four native and hosted calls underneath stood in for.
 *
 * @returns The phone, the steps, and the way to let the sign-out answer.
 */
function aDepartureThatHangs(): AHangingDeparture {
  const phone = aPhoneHoldingAGarden();
  let land = (): void => undefined;
  const heldSession = new Promise<{ readonly error: null }>((resolve) => {
    land = () => {
      resolve({ error: null });
    };
  });

  const refused = (): never => {
    throw new Error('This act deletes an account and nothing else.');
  };

  const steps: RemovalSteps = {
    readIdentities: refused,
    readAccountNames: refused,
    readSpaces: refused,
    remember: refused,
    purgeAccount: () => Promise.resolve({ error: null }),
    deleteIdentity: () => Promise.resolve({ error: null }),
    archiveSpace: refused,
    archiveContainer: refused,
    removePlanting: refused,
    leaveNote: () => undefined,
    endSession: withinTheWaitBudget(() =>
      performSignOut(
        () => heldSession,
        () => Promise.resolve(undefined),
        () =>
          forgetGardenerState((key) => {
            phone.delete(key);
            return Promise.resolve(undefined);
          }),
        openLandingNote(),
      ),
    ),
  };

  return { phone, steps, landTheSignOut: land };
}

describe('a deletion whose sign-out never answers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearLandingNote();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('leaves everything of the gardener’s on the phone while the session is still held', async () => {
    const { phone, steps } = aDepartureThatHangs();

    const act = performRemoval(steps, { kind: 'account' }, NO_GARDEN, A_DAY);
    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);

    // The act finishes rather than holding the gardener on a screen they cannot
    // leave, and the wait that ran out is an unfinished thing rather than a
    // failure.
    expect(await act).toStrictEqual({ kind: 'removed', unfinished: [SIGN_OUT_NOT_ANSWERED] });

    // The defect, in the one assertion that names it. The session is still held,
    // so a phone with its season cleared is a phone the app reads no garden off
    // while `useSession` still answers signed-in, and `SignedIn` in `app.tsx`
    // draws setting up over an account that has just been deleted. Nothing of
    // the gardener's is let go of while the session that reaches it is held, so
    // every key is still here.
    expect([...phone.keys()]).toStrictEqual(EVERY_KEY);
  });

  it('lets this handset go the moment the session really is released', async () => {
    const { phone, steps, landTheSignOut } = aDepartureThatHangs();

    const act = performRemoval(steps, { kind: 'account' }, NO_GARDEN, A_DAY);
    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    await act;

    landTheSignOut();
    await vi.advanceTimersByTimeAsync(0);

    // The gate is read where the session answers and never where the caller gave
    // up, which is what makes the budget a bound on waiting rather than a
    // reordering: the sign-out goes on running underneath the act that has
    // already finished, and the keys go when it lands.
    expect([...phone.keys()]).toStrictEqual(HANDSET_KEYS);
  });
});

describe('two sign-outs in flight at once', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    clearLandingNote();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the sentence the first run left, where a second run is refused', async () => {
    let landTheFirstSession = (): void => undefined;
    const heldSession = new Promise<{ readonly error: null }>((resolve) => {
      landTheFirstSession = () => {
        resolve({ error: null });
      };
    });
    const googleRefuses = (): Promise<never> =>
      Promise.reject(new Error('Play Services unavailable'));
    const forgetNothing = (): Promise<void> => Promise.resolve(undefined);

    // The first press. Google is unreachable, so this run owes the sentence
    // about it, and the session then hangs.
    const first = performSignOut(
      () => heldSession,
      googleRefuses,
      forgetNothing,
      openLandingNote(),
    );
    const released = withinTheWaitBudget(() => first)();
    await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);

    expect(await released).toStrictEqual({ kind: 'failed', message: SIGN_OUT_NOT_ANSWERED });

    // The second press, which the released control allows. `OutlineButton` is
    // disabled while it is working, so this is not a double press: the wait
    // limit gave the control back while the first run was still inside a native
    // call that takes no signal.
    const second = await performSignOut(
      () => Promise.resolve({ error: { message: STILL_SIGNED_IN } }),
      googleRefuses,
      forgetNothing,
      openLandingNote(),
    );

    expect(second).toStrictEqual({ kind: 'failed', message: STILL_SIGNED_IN });

    // The first run's session lands at last, so `useSession` answers null and the
    // sign-in screen mounts and takes what is waiting.
    landTheFirstSession();
    const answered = await first;

    expect(answered).toStrictEqual({ kind: 'signed-out', note: ACCOUNT_STILL_CACHED });

    // The defect, in the one assertion that names it. Both runs owe the same
    // sentence, so matching on the sentence let the second run take back what
    // the first one was still holding the band for, and the sign-in screen drew
    // nothing at all. A sentence is taken back only by the run that left it.
    expect(takeLandingNote()).toBe(ACCOUNT_STILL_CACHED);
  });

  it('still lets a run take back the sentence it left itself', async () => {
    // The guard is about which run, never about whether: a lone sign-out whose
    // session refused leaves the gardener on the screen they pressed from, so
    // nothing mounted to read this and the retry that works clears the cached
    // account before it tries the session again.
    const outcome = await performSignOut(
      () => Promise.resolve({ error: { message: STILL_SIGNED_IN } }),
      () => Promise.reject(new Error('Play Services unavailable')),
      () => Promise.resolve(undefined),
      openLandingNote(),
    );

    expect(outcome).toStrictEqual({ kind: 'failed', message: STILL_SIGNED_IN });
    expect(takeLandingNote()).toBeNull();
  });
});
