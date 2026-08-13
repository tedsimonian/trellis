import type { Reachability } from './notice';
import { createBroadcast, type Unwatch } from './signals';

/**
 * Whether the phone can reach anything at all, and the thing that keeps that
 * answer current.
 *
 * The design system draws offline as a first-class state, and a state the app
 * cannot honestly enter is decoration. So this asks the one host the app already
 * talks to, and treats any answer at all as signal: a 404 proves the request got
 * out and came back, which is the whole question. Only a network failure or a
 * timeout means there is no signal here.
 *
 * It is deliberately not a weather check. The app has no weather service of its
 * own yet, so how fresh the season is has nothing to do with the network and is
 * answered from the season's own dates instead.
 *
 * **Asking once is what this file exists to stop.** A gardener who opened the
 * app at the bottom of the garden used to carry "No signal here" on every tab
 * for the rest of the session however good the signal got, because the one probe
 * ran in a mount effect and nothing ever ran it again. So the answer is followed
 * rather than taken: it is asked again when the app comes back to the
 * foreground, and again on a timer for as long as the answer is no.
 *
 * The retry is deliberately one-sided. Signal returning is the transition
 * nothing else in the app would ever notice, and it is the one that clears a
 * sentence that has stopped being true. Signal going away is noticed the next
 * time the gardener puts the phone down and picks it up, which is what the
 * foreground signal is, and nothing in the app makes a request in between that
 * losing it would spoil.
 *
 * Everything here is pure. The platform half, the real `fetch`, the real
 * `AppState` and the real timer, is in `use-reachability.ts`, so this file can be
 * tested without a device and without a network.
 */

/**
 * How long to wait before asking again, in milliseconds, while the answer is no.
 *
 * Half a minute, because the gardener it is for is walking around a garden and
 * a bar of signal comes back on that sort of scale. It is a request the size of
 * a `HEAD` and it stops the moment the answer changes, so it costs nothing on a
 * phone that has signal and it costs one small request a minute on a phone that
 * does not.
 */
const RETRY_WHILE_UNREACHABLE_MS = 30_000;

/** What the watch needs from the platform underneath it. */
export interface ReachabilitySource {
  /**
   * Asks whether the app's own host answers.
   *
   * @returns Whether there is signal. It never rejects: a failure is an answer.
   */
  readonly probe: () => Promise<Reachability>;
  /**
   * Calls back each time the app comes back to the foreground.
   *
   * @param onForeground - What to do when it does.
   * @returns The way to stop listening.
   */
  readonly watchForeground: (onForeground: () => void) => Unwatch;
  /**
   * Calls back once, after a delay.
   *
   * @param onDue - What to do when the delay is up.
   * @param delayMs - How long to wait, in milliseconds.
   * @returns The way to cancel it.
   */
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
}

/** The answer, shaped as the external store React subscribes to. */
export interface ReachabilityWatch {
  /**
   * Follows the answer.
   *
   * @param onChange - Called each time the held answer is replaced.
   * @returns The way to stop.
   */
  readonly subscribe: (onChange: () => void) => Unwatch;
  /**
   * What the app knew about the network the last time it looked.
   *
   * @returns The reachability. `unknown` before the first answer, which draws
   *          no notice either way.
   */
  readonly read: () => Reachability;
}

/**
 * Builds the app's reachability watch over a platform.
 *
 * Nothing is probed, watched or armed until somebody subscribes, and all three
 * are dropped again when the last listener leaves, so it costs nothing while
 * nobody is drawing the answer.
 *
 * @param source - The probe, the foreground signal and the timer.
 * @returns The watch.
 */
export function createReachabilityWatch(source: ReachabilitySource): ReachabilityWatch {
  let reachability: Reachability = 'unknown';
  let unwatchForeground: Unwatch | null = null;
  let cancelRetry: Unwatch | null = null;
  let asking = false;
  let running = false;
  const followers = createBroadcast(start, stop);

  /** Takes an answer, tells everybody listening, and decides whether to ask again. */
  function settle(answer: Reachability): void {
    asking = false;
    // Nobody is left to hear it, and the watch has already dropped its timer and
    // its listener. Landing an answer here would restart both.
    if (!running) return;
    if (answer !== reachability) {
      reachability = answer;
      followers.tell();
    }
    armRetry();
  }

  /** Asks, unless an answer is already on its way. */
  function ask(): void {
    if (asking) return;
    asking = true;
    void source.probe().then(settle, () => {
      // A source that rejects has still answered the only question being asked,
      // which is whether anything came back.
      settle('unreachable');
    });
  }

  /** Points one timer, and only ever one, at the next attempt. */
  function armRetry(): void {
    cancelRetry?.();
    cancelRetry =
      reachability === 'unreachable' ? source.schedule(ask, RETRY_WHILE_UNREACHABLE_MS) : null;
  }

  /** The first listener has arrived. */
  function start(): void {
    running = true;
    unwatchForeground = source.watchForeground(ask);
    ask();
  }

  /** The last listener has gone. */
  function stop(): void {
    running = false;
    unwatchForeground?.();
    unwatchForeground = null;
    cancelRetry?.();
    cancelRetry = null;
  }

  return { subscribe: followers.subscribe, read: () => reachability };
}
