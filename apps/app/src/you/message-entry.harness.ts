import { opensDailyMessage as reallyOpensDailyMessage } from './message-entry.ts';

/**
 * Whether the daily-message row is a way through, answered for the harness.
 *
 * `metro.config.js` resolves this file in place of `message-entry.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **It delegates unless it is asked not to**, which is the rule
 * `google-auth.harness.ts` keeps: a picture of the You tab has to show the row
 * the app really draws, and that row is a statement with no chevron on it. Only
 * a surface that is about the screen behind the row asks for it to open, and
 * only that surface's picture shows the mark.
 *
 * It exists because the screen is built and held off the shipped app by one
 * constant, so without this there is no way to look at it at all, in either
 * palette. `tools/visual-harness/SURFACES.md` says so on both of its rows.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/**
 * Where the harness names what it wants of the daily message.
 *
 * The same key `reach-account.harness.ts` reads, because the two answers are one
 * request: a surface that is about this screen says which state to draw it in,
 * and a surface that is not says nothing and gets the row the app draws.
 */
const HARNESS_REACH_KEY = 'trellis.harness.reach.v1';

/** Whether this run named a state at all. Read at module load, as the row is drawn on the first frame. */
const ASKED: boolean = (() => {
  try {
    return globalThis.localStorage.getItem(HARNESS_REACH_KEY) !== null;
  } catch {
    return false;
  }
})();

/**
 * Whether the daily-message row is a way through.
 *
 * @returns True where the harness asked for the screen, and the app's own answer
 *          otherwise.
 */
export function opensDailyMessage(): boolean {
  return ASKED || reallyOpensDailyMessage();
}
