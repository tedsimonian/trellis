import type { WeeklyTimeBudget } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { ACCOUNT_DEFAULT_TIME_BUDGET } from './time-budget';
import { readTimeBudget, writeTimeBudget } from './time-budget-account';

/**
 * The band the gardener says their week holds, held once for the app.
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
 * **Nothing is marked until it is stored.** `component-surfaces.html` draws the
 * failure state of this very screen and states what is true underneath it: "You
 * still have 30 minutes a week and nothing has changed." So a write that did
 * not land puts the held answer back to whatever the account still holds, and
 * the screen draws the failure over it.
 *
 * **The failed state offers no action of its own**, for the card's own reason:
 * the three answers are already on the screen and they are the retry it offers.
 */

/** The stored band, and the one way to change it. */
export interface TimeBudgetHandle {
  /** What the account says. The account default until the read lands. */
  readonly budget: WeeklyTimeBudget;
  /** True once the account has been read, so a stored band does not flash. */
  readonly ready: boolean;
  /** How much time the gardener says their week holds. */
  readonly setBudget: (value: WeeklyTimeBudget) => void;
  /** True when the last change did not reach the account. */
  readonly saveFailed: boolean;
}

/**
 * Follows the account's weekly time budget for as long as the app is mounted.
 *
 * @returns The band, whether it has been read, and the way to change it.
 */
export function useTimeBudget(): TimeBudgetHandle {
  const [budget, setBudgetState] = useState<WeeklyTimeBudget>(ACCOUNT_DEFAULT_TIME_BUDGET);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // What the account is known to hold. Anything else is a write owed. A ref
  // rather than state, because it settles a write that has already happened and
  // must not draw the screen again.
  const stored = useRef<WeeklyTimeBudget | null>(null);

  useEffect(() => {
    let subscribed = true;
    readTimeBudget().then(
      (read) => {
        if (!subscribed) return;
        stored.current = read;
        setBudgetState(read);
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
    // already holds this band, and nothing to write while the app sits in the
    // failed state: one gardener action is one attempt, and the way out of that
    // state is answering again.
    if (!ready || budget === stored.current || saveFailed) return;

    // Disarmed by the cleanup below when a later change starts its own write, so
    // an earlier write landing late cannot report on a band that is no longer
    // the one on screen.
    let current = true;
    writeTimeBudget(budget).then(
      () => {
        if (!current) return;
        stored.current = budget;
        setSaveFailed(false);
      },
      () => {
        if (!current) return;
        // The mark goes back where the account still has it, which is the card's
        // own rule.
        const held = stored.current;
        if (held !== null) setBudgetState(held);
        setSaveFailed(true);
      },
    );

    return () => {
      current = false;
    };
  }, [ready, budget, saveFailed]);

  return {
    budget,
    ready,
    saveFailed,
    setBudget: (value) => {
      setBudgetState(value);
      setSaveFailed(false);
    },
  };
}
