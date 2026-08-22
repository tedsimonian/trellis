import { useSyncExternalStore } from 'react';

import { schedule, watchForeground } from './device-signals';
import { env } from './env';
import type { Reachability } from './notice';
import { probeHost } from './probe-host';
import { createReachabilityWatch, type ReachabilitySource } from './reachability';

/**
 * The phone half of the reachability watch: the real request, the real
 * foreground signal and the real timer.
 *
 * The rule this file holds is in `reachability.ts` and is tested there, and the
 * request itself is in `probe-host.ts`. This is the edge, in the same shape
 * `use-clock.ts` is the edge for the clock: platform calls, no decisions. The
 * one thing it decides is which host is asked, and that is the one thing the
 * visual harness's stand-in beside it answers differently.
 */

// The same two platform calls the clock takes, for the same reason: the gardener
// who has walked back up the garden is holding a phone that has just come back
// to the foreground. The host asked is the one the app already talks to, because
// a probe of somewhere else would be a claim about somebody else's network.
const deviceSource: ReachabilitySource = {
  probe: () => probeHost(env.EXPO_PUBLIC_SUPABASE_URL),
  watchForeground,
  schedule,
};

/**
 * The app's one reachability watch.
 *
 * At module scope on purpose, exactly as the clock is: both tabs draw this
 * answer, and two watches would let the day and the diary disagree about
 * whether there is signal.
 */
const appReachability = createReachabilityWatch(deviceSource);

/**
 * What the app knew about the network the last time it looked.
 *
 * Subscribing rather than reading is what makes the answer change: the watch
 * asks again when the app returns to the foreground and, while the answer is no,
 * on its own timer, and every screen holding this hook is handed the new answer
 * at once.
 *
 * @returns The reachability. `unknown` before the first answer, which draws no
 *          notice either way.
 */
export function useReachability(): Reachability {
  return useSyncExternalStore(appReachability.subscribe, appReachability.read);
}
