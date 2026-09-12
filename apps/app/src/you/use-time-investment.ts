import { sameInvestment, type TimeInvestment } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { accountWrites } from '../account-writes';

import { ACCOUNT_DEFAULT_TIME_INVESTMENT } from './time-investment';
import { readTimeInvestment, writeTimeInvestment } from './time-investment-account';

/**
 * How much time the gardener says they can give the garden, held once for the
 * app.
 *
 * The same store `use-reach.ts` is, against the same table and with the same
 * failure: the answer lives on the account because the engine plans against
 * the account, so a write that did not land is a change that did not happen and
 * the screen has to say so rather than swallow it.
 *
 * The setter folds into whatever React holds rather than into the render it was
 * drawn from, and the write follows the settled value rather than being
 * computed beside it, which is the rule all three of this app's stores keep.
 *
 * **The write goes through `account-writes.ts`**, which is the one boundary
 * every account setting is written through and which keeps one write in the air
 * at a time. It matters more here than it did for the band this replaces: the
 * view carries a dial and two selectors, so a gardener pressing the dial four
 * times is four answers inside one round trip, where a list of five bands was
 * one press. Dropping a refused offer is safe because `set_time_investment`
 * takes all three parts, so a later answer is the earlier one with the change
 * already folded in. What the account is known to hold is state rather than a
 * ref for the boundary's own reason: a landing has to reach the write effect
 * for the answer waiting behind it to go.
 *
 * **Nothing is marked until it is stored.** `component-surfaces.html` draws the
 * failure state of this very row and states what is true underneath it: the
 * gardener still has the week the account holds and nothing has changed. So a
 * write that did not land puts the held answer back to whatever the account
 * still holds, and the tab draws the failure over it.
 *
 * **The failed state offers no action of its own**, for the card's own reason:
 * the controls that set the week are one press away on the view they were
 * pressed on, and they are the retry it offers.
 */

/** The stored week, and the one way to change it. */
export interface TimeInvestmentHandle {
  /** What the account says. The account default until the read lands. */
  readonly investment: TimeInvestment;
  /** True once the account has been read, so a stored week does not flash. */
  readonly ready: boolean;
  /** How much time the gardener says they can give. */
  readonly setInvestment: (value: TimeInvestment) => void;
  /** True when the last change did not reach the account. */
  readonly saveFailed: boolean;
}

/**
 * Follows the account's time investment for as long as the app is mounted.
 *
 * @returns The week, whether it has been read, and the way to change it.
 */
export function useTimeInvestment(): TimeInvestmentHandle {
  const [investment, setInvestmentState] = useState<TimeInvestment>(
    ACCOUNT_DEFAULT_TIME_INVESTMENT,
  );
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // What the account is known to hold. Anything else is a write owed. State
  // rather than a ref, because the effect below is what offers the answer
  // waiting behind a write that has just landed, and a ref would not reach it.
  const [stored, setStored] = useState<TimeInvestment | null>(null);
  // This store's own writer, which is what keeps one write in the air at a time.
  const writes = useRef(accountWrites<TimeInvestment>('time_investment'));

  useEffect(() => {
    let subscribed = true;
    readTimeInvestment().then(
      (read) => {
        if (!subscribed) return;
        setStored(read);
        setInvestmentState(read);
        setReady(true);
      },
      () => {
        // A read that did not land leaves the row with nothing to state. The row
        // is drawn from `ready`, so it stays off the list rather than stating
        // the account default, which would be the app telling a gardener they
        // had asked for ten minutes a week when they may have asked for an hour.
      },
    );
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    // Nothing to write before the read lands, nothing to write when the account
    // already holds this week, and nothing to write while the app sits in the
    // failed state: one gardener action is one attempt, and the way out of that
    // state is answering again.
    //
    // Part for part rather than by identity, which is where this parts from the
    // band it replaces: a week is three parts rather than a label, so `===` on
    // a fresh object would read every answer as a change and write the account's
    // own answer straight back to it.
    if (!ready || saveFailed) return;
    if (stored !== null && sameInvestment(investment, stored)) return;

    // Refused where a write is already in the air, and offered again by this
    // same effect when that one records what the account holds.
    writes.current.offer({
      value: investment,
      write: writeTimeInvestment,
      landed: (value) => {
        setStored(value);
        setSaveFailed(false);
      },
      refused: () => {
        // The answer goes back where the account still has it, which is the
        // card's own rule.
        if (stored !== null) setInvestmentState(stored);
        setSaveFailed(true);
      },
    });
  }, [ready, investment, stored, saveFailed]);

  return {
    investment,
    ready,
    saveFailed,
    setInvestment: (value) => {
      setInvestmentState(value);
      setSaveFailed(false);
    },
  };
}
