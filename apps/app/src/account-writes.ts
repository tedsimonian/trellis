import { logFailure } from './log';

/**
 * The one boundary every account setting is written through.
 *
 * Three settings live on the account rather than on the device, and each one is
 * reached from the You tab: the two units, the notifications, and the week the
 * gardener says they have. Before
 * this each store issued its own write the moment its own value moved, so two
 * presses inside one round trip put two requests in the air at once and the
 * account settled on whichever one the server happened to apply last. The next
 * launch then drew the discarded answer back over the gardener.
 *
 * **One write at a time, per setting.** While a write is in the air a later
 * answer is not sent, and it is not put in a line behind the one that is:
 * `offer` refuses it, and the store's own effect offers again the moment the
 * write in the air records what the account now holds. So a chain of presses
 * costs one write per round trip rather than one per press, the account is given
 * each answer in the order the gardener gave it, and the last answer they chose
 * is the one it ends on.
 *
 * **A refused offer is safe to drop only because one setting's write carries the
 * whole of that setting's answer.** `set_unit_preferences` takes both columns,
 * `set_notification_preferences` takes every kind's answer and the hour
 * together, and `set_time_investment` takes all three of its own. Each store
 * therefore holds one value that is the whole answer, and a later value is the
 * earlier one with the change after it already folded in, so nothing is lost by
 * sending only the latest. A setting whose write carried a fragment could not
 * use this boundary, and there is none.
 *
 * **Two settings do not block each other**, because each store makes a writer of
 * its own. They are three separate rows answering three separate questions
 * against three separate functions, so ordering one against another would
 * describe nothing a gardener could observe and would let a slow notifications
 * write hold up a unit row.
 *
 * **A writer belongs to one mounted store, rather than living at module scope.**
 * `account.tsx` mounts each of the three exactly once and says why a second copy
 * would be a defect: two copies of the value would disagree with each other
 * whatever their writes did, so a module-scope writer would order requests for
 * two stores that were already fighting over the answer. A writer per store is
 * therefore the same guarantee in every arrangement the app can reach, and it is
 * discarded with the store rather than outliving it.
 *
 * **Every refused write leaves its reason in the log**, which is the gap the two
 * `you/` stores had: the card a gardener reads carries no code, per
 * `component-states.html`, so without this nobody, maintainer included, could
 * tell a refused connection from a refused session from a schema with no write
 * path. It is named per setting so one search finds the right one.
 *
 * Pure, and it stays pure: no React and no Supabase. Each store hands it the
 * call to make and the two ways the answer comes back.
 */

/**
 * Every setting that lives on the account.
 *
 * Closed, so a fourth cannot be added without saying what the log calls it. It
 * is also the list itself: these are the write paths this boundary owns, which
 * is `set_unit_preferences`, `set_notification_preferences` and
 * `set_time_investment`.
 *
 * The city a new bed is planned against is deliberately not one of them.
 * `you/change-city.ts` writes a device key rather than an account column, so it
 * has no account write to order; it joins this list on the day it gets one.
 */
export type AccountSetting = 'units' | 'notifications' | 'time_investment';

/**
 * What the log calls a change to each of them that did not reach the account.
 *
 * A `Record` over the vocabulary, so a fourth setting cannot ship with a refused
 * write nobody can find in a log. Each phrase is what `log.ts` asks a caller to
 * own: a fixed line naming what did not happen, in a maintainer's words rather
 * than a gardener's.
 */
const NOT_WRITTEN: Readonly<Record<AccountSetting, string>> = {
  units: 'a change to the units did not reach the account',
  notifications: 'a change to the notifications did not reach the account',
  time_investment: 'a change to the time investment did not reach the account',
};

/** What one offer is: the answer, the call that sends it, and the two outcomes. */
export interface OwedWrite<T> {
  /** The whole of what the account should hold. */
  readonly value: T;
  /** Sends it, raising where it did not land. */
  readonly write: (value: T) => Promise<void>;
  /** Records that the account holds it now, which is what lets the next offer through. */
  readonly landed: (value: T) => void;
  /**
   * Puts the setting back where the account still has it, and says so.
   *
   * Told nothing about the reason, because the reason is already in the log by
   * then and the card a gardener reads may not carry one.
   */
  readonly refused: (value: T) => void;
}

/** One setting's writes, taken one at a time. */
export interface AccountWrites<T> {
  /**
   * Offers what the account is owed.
   *
   * Where nothing is in the air the write goes at once. Where something is, this
   * offer is dropped and the caller offers again once `landed` has recorded what
   * the account holds, which is what every store's own write effect does by
   * depending on that recording.
   *
   * @param owed - The answer, the call, and the two outcomes.
   */
  readonly offer: (owed: OwedWrite<T>) => void;
}

/**
 * Whatever was thrown, as one line worth keeping.
 *
 * @param thrown - What the write rejected with.
 * @returns The reason, for the log and for nowhere else.
 */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/**
 * Makes the writer one store's account setting is written through.
 *
 * @param setting - Which setting this writer owns, which names it in the log.
 * @returns The writer, which holds nothing but whether a write is in the air.
 */
export function accountWrites<T>(setting: AccountSetting): AccountWrites<T> {
  // Whether a write is in the air. The whole of what this boundary holds: it
  // never holds a value, so it can never send one the gardener has moved past.
  let inTheAir = false;

  return {
    offer(owed: OwedWrite<T>): void {
      if (inTheAir) return;
      inTheAir = true;
      owed.write(owed.value).then(
        () => {
          // Cleared before the recording, so a store whose recording reaches its
          // own write effect finds the boundary free rather than dropping the
          // answer it owes next.
          inTheAir = false;
          owed.landed(owed.value);
        },
        (thrown: unknown) => {
          inTheAir = false;
          // Recorded whether or not anything is drawn about it, because a write
          // that keeps failing quietly is the state nobody would otherwise see.
          logFailure(NOT_WRITTEN[setting], reasonFrom(thrown));
          owed.refused(owed.value);
        },
      );
    },
  };
}
