import { logFailure } from '../log';

/**
 * What the app can say about a thing that was thrown while it was starting.
 *
 * **This is the one place in the product where a reason is drawn rather than
 * logged.** `component-states.html` says "No code on the surface; the code goes
 * to the log", and every other failure in this app obeys it: the gardener reads
 * a card in their own words and the reason goes to `log.ts`. That rule is about
 * a failure inside a running app, where there is a screen to read the card on
 * and a maintainer who can reach the log. Neither is true here. The app on the
 * captain's handset stopped at launch on 29 August 2026 and said nothing at all,
 * and reading its log needs a cable, a machine and `adb`, so for a week the only
 * thing anybody knew was that it did not open. So this screen carries the reason,
 * and the log line is kept beside it rather than replaced.
 *
 * **Nothing leaves the handset.** No network call, no crash reporter, no
 * analytics event, not now and not behind a flag. `analytics/` cannot carry this
 * even by accident, because its vocabulary is closed in the type system and it
 * has no shape for free text at all; see `log.ts`, which says the same thing
 * about itself. What is on the screen is selectable, and a person reading it is
 * the whole delivery mechanism.
 */

/** What was thrown, in the two pieces a person needs to act on it. */
export interface Crash {
  /**
   * The one line at the top: the kind of thing that was thrown and what it said.
   *
   * Never empty. A thrown thing that says nothing is described rather than left
   * blank, because a screen with a heading and a gap under it says less than a
   * screen that admits it was handed nothing.
   */
  readonly message: string;
  /**
   * Where it came from, or null where the thrown thing carried no stack.
   *
   * Only an `Error` carries one, and code that throws a string or an object
   * carries none, so null here is an ordinary answer rather than a failure to
   * read one.
   */
  readonly stack: string | null;
}

/** How the log line names this, so one search finds every one of them. */
const CRASH_ACT = 'the app could not start';

/**
 * Whatever a `catch` was handed, in the shape the screen draws.
 *
 * @param thrown - The value the throw carried, which JavaScript does not
 *                 promise is an `Error`.
 * @returns What to say about it.
 */
export function crashFrom(thrown: unknown): Crash {
  if (thrown instanceof Error) {
    const said = thrown.message === '' ? thrown.name : `${thrown.name}: ${thrown.message}`;
    return { message: said, stack: thrown.stack ?? null };
  }
  if (typeof thrown === 'string' && thrown !== '') {
    return { message: thrown, stack: null };
  }
  return { message: `Something that is not an error was thrown: ${textOf(thrown)}`, stack: null };
}

/**
 * Writes the crash to the device log as well as drawing it.
 *
 * The screen is what the captain reads without a cable, and this is what
 * `adb logcat` and the Metro console still show, so the change of posture takes
 * nothing away from the route that already existed.
 *
 * @param crash - What was thrown.
 */
export function logCrash(crash: Crash): void {
  logFailure(CRASH_ACT, crash.stack ?? crash.message);
}

/**
 * A thrown thing described, without letting the describing throw in its turn.
 *
 * `String(x)` runs `x.toString()`, which a symbol refuses outright and an object
 * can be written to throw from. A crash reporter that crashes reports nothing.
 *
 * @param thrown - The value the throw carried.
 * @returns Whatever it can be called.
 */
function textOf(thrown: unknown): string {
  try {
    return String(thrown);
  } catch {
    return 'a value that cannot be described';
  }
}
