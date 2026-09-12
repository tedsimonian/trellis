import { type NotificationKind } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { accountWrites } from '../account-writes';

import { readReach, writeReach } from './reach-account';
import { ACCOUNT_DEFAULT_REACH, withNotification, type Reach } from './reach';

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
 * **It is one store for every kind of message and for the hour alike**, because
 * they are one setting: `set_notification_preferences` takes the whole of how
 * the product reaches one gardener in one call, and the notification settings
 * view is one screen. A store per kind would be a store per row, which is the
 * arrangement this whole view was built to stop.
 *
 * Both setters fold into whatever React holds rather than into the render they
 * were drawn from, and the write follows the settled value rather than being
 * computed beside it. Turning the daily message off and moving its hour in one
 * tick then keeps both, on the screen and in the database alike.
 *
 * **The write goes through `account-writes.ts`, which is the one boundary every
 * account setting is written through.** Two rows pressed in separate ticks used
 * to put two requests in the air at once, so the account settled on whichever
 * the server applied last rather than on the answer the gardener chose last.
 * Now one write is in the air at a time: a press made while one is out is not
 * sent, and the effect below offers again the moment that write records what the
 * account holds. That is why what the account is known to hold is state rather
 * than a ref, which is the one thing this store gave up to get the ordering: a
 * landing has to reach this effect for the answer waiting behind it to go.
 *
 * **Nothing is marked until it is stored.** `screens-daily-message.html` states
 * that as a rule of its own: "The answer that stands is the answer the account
 * holds. A press that failed leaves the mark where it was, because moving it and
 * then moving it back would tell the gardener the change happened." So a write
 * that did not land puts the held answer back to whatever the account still
 * holds, and the screen draws the failure over it. That roll-back is exact
 * rather than approximate, because only one write can have been in the air: what
 * the account holds is what the last landed write carried, or what the read
 * found. It takes every row back with it, which is the property that lets a
 * refused offer be dropped at all: one write carries the whole answer, so the
 * answer it rolls back to is the whole answer too.
 *
 * **The failed state offers no action of its own**, for the same card's reason:
 * the rows are already on the screen and they are the retry it offers, so a
 * control inside the failure would be "a second control for the same act,
 * sitting below the one that already does it".
 */

/** The stored answer, and the two ways to change it. */
export interface ReachHandle {
  /** What the account says. The account default until the read lands. */
  readonly reach: Reach;
  /** True once the account has been read, so a stored answer does not flash. */
  readonly ready: boolean;
  /** Whether one kind of message is wanted. */
  readonly setNotification: (kind: NotificationKind, enabled: boolean) => void;
  /** Which hour of the gardener's own day the daily message arrives on. */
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
  // What the account is known to hold. Anything else is a write owed. State
  // rather than a ref, because the effect below is what offers the answer
  // waiting behind a write that has just landed, and a ref would not reach it.
  const [stored, setStored] = useState<Reach | null>(null);
  // This store's own writer, which is what keeps one write in the air at a time.
  // Held rather than made per render, so the one in the air is the one every
  // later offer is refused by.
  const writes = useRef(accountWrites<Reach>('notifications'));

  useEffect(() => {
    let subscribed = true;
    readReach().then(
      (read) => {
        if (!subscribed) return;
        setStored(read);
        setReach(read);
        setReady(true);
      },
      () => {
        // A read that did not land leaves the view with nothing to state. The
        // rows are drawn from `ready`, so they stay off the list rather than
        // stating each kind's declared default, which would be the app inventing
        // answers the gardener may never have given.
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
    if (!ready || reach === stored || saveFailed) return;

    // Refused where a write is already in the air, and offered again by this
    // same effect when that one records what the account holds. Nothing is
    // disarmed on the way out: a write that lands has to record its answer even
    // where a later press has moved the screen past it, because that recording
    // is what sends the later press.
    writes.current.offer({
      value: reach,
      write: writeReach,
      landed: (value) => {
        setStored(value);
        setSaveFailed(false);
      },
      refused: () => {
        // The marks go back where the account still has them, which is the
        // card's own rule. The same object rather than a copy of it, so the
        // guard above recognises it as the stored answer and no second write
        // follows the roll-back.
        if (stored !== null) setReach(stored);
        setSaveFailed(true);
      },
    });
  }, [ready, reach, stored, saveFailed]);

  return {
    reach,
    ready,
    saveFailed,
    setNotification: (kind, enabled) => {
      setReach((current) => withNotification(current, kind, enabled));
      setSaveFailed(false);
    },
    setHour: (value) => {
      setReach((current) => ({ ...current, hourLocal: value }));
      setSaveFailed(false);
    },
  };
}
