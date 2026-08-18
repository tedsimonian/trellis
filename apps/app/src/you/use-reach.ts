import { useEffect, useRef, useState } from 'react';

import { readReach, writeReach } from './reach-account';
import { ACCOUNT_DEFAULT_REACH, type Reach } from './reach';

/**
 * The gardener's own answer about being reached, held once for the app.
 *
 * It is the same store `record/provider.tsx` is, with one difference that
 * changes how it fails: this answer lives on the account rather than on the
 * device, because the server is what sends. `use-unit-preferences.ts` already
 * said what that means when it wrote its own device write off as fire and
 * forget: "when these become account columns the write becomes the same shape
 * against Supabase and the failure gets a visible retry, because losing an
 * account setting silently is a different matter from losing a device one".
 * This is that shape, and the retry is the one action the failed state offers.
 *
 * Both setters fold into whatever React holds rather than into the render they
 * were drawn from, and the write follows the settled value rather than being
 * computed beside it. Switching the message off and moving its hour in one tick
 * then keeps both, on the screen and in the database alike.
 *
 * **Nothing is marked until it is stored.** `screens-daily-message.html` states
 * that as a rule of its own: "The answer that stands is the answer the account
 * holds. A press that failed leaves the mark where it was, because moving it and
 * then moving it back would tell the gardener the change happened." So a write
 * that did not land puts the held answer back to whatever the account still
 * holds, and the screen draws the failure over it.
 *
 * **The failed state offers no action of its own**, for the same card's reason:
 * the two answers are already on the screen and they are the retry it offers, so
 * a control inside the message would be "a second control for the same act,
 * sitting below the one that already does it".
 */

/** The stored answer, and the two ways to change it. */
export interface ReachHandle {
  /** What the account says. The account default until the read lands. */
  readonly reach: Reach;
  /** True once the account has been read, so a stored answer does not flash. */
  readonly ready: boolean;
  /** Whether the daily message is wanted at all. */
  readonly setEnabled: (value: boolean) => void;
  /** Which hour of the gardener's own day it arrives on. */
  readonly setHour: (value: number) => void;
  /** True when the last change did not reach the account. */
  readonly saveFailed: boolean;
}

/**
 * Follows the account's reach setting for as long as the app is mounted.
 *
 * @returns The answer, whether it has been read, and the ways to change it.
 */
export function useReach(): ReachHandle {
  const [reach, setReach] = useState<Reach>(ACCOUNT_DEFAULT_REACH);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // What the account is known to hold. Anything else is a write owed. A ref
  // rather than state, because it settles a write that has already happened and
  // must not draw the screen again.
  const stored = useRef<Reach | null>(null);

  useEffect(() => {
    let subscribed = true;
    readReach().then(
      (read) => {
        if (!subscribed) return;
        stored.current = read;
        setReach(read);
        setReady(true);
      },
      () => {
        // A read that did not land leaves the screen with nothing to state. The
        // row is drawn from `ready`, so it stays off the list rather than
        // stating the account default, which would be the app inventing an
        // answer the gardener may never have given.
      },
    );
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    // Nothing to write before the read lands, and nothing to write when the
    // account already holds this answer, which is also what the roll-back below
    // leaves behind. Nothing to write while the app sits in the failed state
    // either: one gardener action is one attempt, and the way out of that state
    // is answering again.
    if (!ready || reach === stored.current || saveFailed) return;

    // Disarmed by the cleanup below when a later change starts its own write, so
    // an earlier write landing late cannot report on an answer that is no longer
    // the one on screen.
    let current = true;
    writeReach(reach).then(
      () => {
        if (!current) return;
        stored.current = reach;
        setSaveFailed(false);
      },
      () => {
        if (!current) return;
        // The mark goes back where the account still has it, which is the card's
        // own rule. The same object rather than a copy of it, so the guard above
        // recognises it as the stored answer and no second write follows the
        // roll-back.
        const held = stored.current;
        if (held !== null) setReach(held);
        setSaveFailed(true);
      },
    );

    return () => {
      current = false;
    };
  }, [ready, reach, saveFailed]);

  return {
    reach,
    ready,
    saveFailed,
    setEnabled: (value) => {
      setReach((current) => ({ ...current, enabled: value }));
      setSaveFailed(false);
    },
    setHour: (value) => {
      setReach((current) => ({ ...current, hourLocal: value }));
      setSaveFailed(false);
    },
  };
}
