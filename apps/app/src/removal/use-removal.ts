import { useState } from 'react';

import { useAccount } from '../account';
import { deviceDateOf } from '../day/calendar';
import { bookRows } from '../diary/book';
import { logFailure } from '../log';
import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
import { useSeason, useSeasonStore } from '../use-season';

import { removalAsk, type Removal, type RemovalAsk } from './ask';
import { removalSteps } from './post-removal';
import { performRemoval, type RemovalFailure, type RemovalSteps } from './write';

/**
 * The confirmation screen's own state: what it says, what it is doing, and what
 * did not happen.
 *
 * The three that matter are all facts about the act rather than about a control,
 * which is why they are held here and not inside the buttons: the failure is
 * said above them, the way back is drawn shut while the write is in the air, and
 * the route is only left once the account has answered.
 */

/** What the screen reads and the two things it can do. */
export interface RemovalHandle {
  /**
   * Everything the screen draws, or null where the season no longer holds the
   * thing.
   *
   * A race rather than a fault: this screen is pushed over a tab that goes on
   * rebuilding its own garden behind it, and another handset can archive the
   * same bed while it is open. The screen says so rather than drawing an ask
   * about nothing.
   */
  readonly ask: RemovalAsk | null;
  /** True while the account is being told, which is what the controls draw. */
  readonly working: boolean;
  /**
   * How far the last attempt got, or null where none has stopped.
   *
   * Not a boolean, because deleting an account is two writes to two services and
   * the first can land while the second does not. The card in front of the
   * gardener then has to say which, so `ask.failure` carries the words for each
   * and this says which of them to draw.
   */
  readonly failed: RemovalFailure | null;
  /**
   * True while device storage has not answered yet.
   *
   * The frame it takes is the canvas and nothing else, which is the answer
   * `timeline-task-detail.html` settled for the same moment on the task detail
   * view: nothing is known yet, and a card saying the thing has gone would be a
   * claim about a garden nobody has read.
   */
  readonly reading: boolean;
  /** Does it. */
  readonly act: () => void;
  /** Leaves everything exactly as it is. */
  readonly keep: () => void;
}

/**
 * How many entries the gardener's book holds.
 *
 * Counted off `bookRows`, which is the one place in the product that decides
 * what an entry is, rather than counted again here: the account's row says
 * *Diary entries*, and two definitions of that would let the figure on this
 * screen disagree with the book the gardener can open.
 *
 * Only the account asks, because it is the one caller whose diary really goes,
 * and only the account pays for it: the book is folded over the whole season.
 *
 * @param rows - Whatever `bookRows` returned.
 * @returns The count.
 */
function entriesIn(rows: readonly { readonly kind: string }[]): number {
  return rows.filter((row) => row.kind === 'entry' || row.kind === 'failure').length;
}

/**
 * Follows one removal from the ask to the account's answer.
 *
 * **The write is awaited and never queued**, which is the one place in the
 * product an answer does not go to the device first.
 * `component-confirm-destructive.html` states why: a deletion that stands on the
 * phone and has not reached the account is a garden that comes back on the next
 * handset, and a gardener who watched their bed disappear would meet it again.
 * So the season is folded after the account said yes, and a failure leaves both
 * copies exactly where they were.
 *
 * @param removal - What the route was opened about.
 * @param onDone - What closing the screen does. Called on the way back and on a
 *        removal that happened, and not on one that did not.
 * @param steps - The four calls, which the real screen never passes.
 * @returns The screen, and the two things it can do.
 */
export function useRemoval(
  removal: Removal,
  onDone: () => void,
  steps: RemovalSteps = removalSteps,
): RemovalHandle {
  const season = useSeason();
  const store = useSeasonStore();
  const record = useRecord();
  const clock = useClock();
  const { units } = useAccount();
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState<RemovalFailure | null>(null);
  const today = deviceDateOf(clock);
  const log = record.log;

  const entries =
    removal.kind === 'account' && log !== null
      ? entriesIn(bookRows(season, log, today, units.preferences))
      : 0;
  const ask =
    log === null ? null : removalAsk({ season, log, today, removal, diaryEntries: entries });

  const run = async (): Promise<void> => {
    setWorking(true);
    setFailed(null);
    const outcome = await performRemoval(steps, removal, clock.toISOString());
    if (outcome.kind === 'failed') {
      // No code reaches the surface, per `component-states.html`: the card says
      // the thing is still here in the gardener's own words and the reason is
      // read in the log. Without this nobody, maintainer included, could tell a
      // refused connection from a refused session.
      logFailure('removal', outcome.reason);
      setWorking(false);
      setFailed(outcome.failure);
      return;
    }
    // The account is not folded here. Deleting it ends the session in the same
    // act and lets this handset go with it, so there is no season left to take
    // a space out of. See `deleteAccount` in `write.ts`.
    if (removal.kind !== 'account') store.remove(removal, today);
    setWorking(false);
    onDone();
  };

  return {
    ask,
    working,
    failed,
    reading: log === null,
    act: () => {
      void run();
    },
    // Shut while the write is in the air, which is what the controls draw. It is
    // the one control in the product where a press mid-act would be answering a
    // question that has already been sent.
    keep: () => {
      if (!working) onDone();
    },
  };
}
