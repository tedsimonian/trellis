/**
 * The two things every followed answer in this app is made of.
 *
 * The clock and the reachability watch are the same shape: one value held for
 * the whole app, refreshed by the platform underneath it, read by every screen
 * through `useSyncExternalStore`. They differ in what they hold and in what
 * makes them look again, and in nothing else, so the bookkeeping is here once
 * rather than in each of them.
 *
 * Pure, and it stays pure. The platform half of both is `device-signals.ts`.
 */

/** What a caller does to stop listening, or to cancel a call that has not come yet. */
export type Unwatch = () => void;

/** A set of listeners that starts something when it fills and stops it when it empties. */
export interface Broadcast {
  /**
   * Adds a listener, starting the source if it is the first.
   *
   * @param onChange - Called each time the held value is replaced.
   * @returns The way to stop, which stops the source with the last listener.
   */
  readonly subscribe: (onChange: () => void) => Unwatch;
  /** Tells everybody currently listening that the held value has changed. */
  readonly tell: () => void;
}

/**
 * Builds that set.
 *
 * Nothing is watched while nobody is reading, which is what makes a module-scope
 * store cost nothing before the first screen mounts and nothing after the last
 * one goes.
 *
 * @param start - Run when the first listener arrives.
 * @param stop - Run when the last one leaves.
 * @returns The broadcast.
 */
export function createBroadcast(start: () => void, stop: () => void): Broadcast {
  const listeners = new Set<() => void>();
  return {
    subscribe(onChange: () => void): Unwatch {
      // Started before the listener joins, so that a source that answers at once
      // is never a notification to somebody who has not finished subscribing.
      if (listeners.size === 0) start();
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
        if (listeners.size === 0) stop();
      };
    },
    tell(): void {
      // A copy, because a listener is free to unsubscribe on being told.
      for (const listener of [...listeners]) listener();
    },
  };
}
