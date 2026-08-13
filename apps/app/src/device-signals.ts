import { AppState } from 'react-native';

import type { Unwatch } from './signals';

/**
 * The two platform calls a followed answer is refreshed by.
 *
 * The clock and the reachability watch both look again when the app comes back
 * to the gardener's hand, and both arm one timer at a time. Neither of those is
 * a decision, so both live here and the rules live in the pure modules that take
 * this as their source.
 */

/**
 * Calls back each time the app comes back to the foreground.
 *
 * The same subscription `use-session.ts` uses for the token refresh. `active` is
 * the only status that means the app is back in front of somebody; the others
 * are it leaving.
 *
 * @param onForeground - What to do when it does.
 * @returns The way to stop listening.
 */
export function watchForeground(onForeground: () => void): Unwatch {
  const subscription = AppState.addEventListener('change', (status) => {
    if (status === 'active') onForeground();
  });
  return () => {
    subscription.remove();
  };
}

/**
 * Calls back once, after a delay.
 *
 * @param onDue - What to do when the delay is up.
 * @param delayMs - How long to wait, in milliseconds.
 * @returns The way to cancel it.
 */
export function schedule(onDue: () => void, delayMs: number): Unwatch {
  const timer = setTimeout(onDue, delayMs);
  return () => {
    clearTimeout(timer);
  };
}
