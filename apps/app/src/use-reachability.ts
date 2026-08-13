import { useSyncExternalStore } from 'react';

import { schedule, watchForeground } from './device-signals';
import { env } from './env';
import type { Reachability } from './notice';
import { createReachabilityWatch, type ReachabilitySource } from './reachability';

/**
 * The phone half of the reachability watch: the real request, the real
 * foreground signal and the real timer.
 *
 * The rule this file holds is in `reachability.ts` and is tested there. This is
 * the edge, in the same shape `use-clock.ts` is the edge for the clock: platform
 * calls, no decisions.
 */

/**
 * How long to wait for an answer, in milliseconds.
 *
 * Short, because this decides whether one line of text appears and the screen
 * behind it is already drawn from what the app had. Waiting longer would only
 * make a bad connection look like a working one for longer.
 */
const PROBE_TIMEOUT_MS = 4000;

/**
 * Asks whether the app's own host answers.
 *
 * @returns Whether there is signal.
 */
async function probeReachability(): Promise<Reachability> {
  try {
    await fetch(env.EXPO_PUBLIC_SUPABASE_URL, {
      method: 'HEAD',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    return 'reachable';
  } catch {
    return 'unreachable';
  }
}

// The same two platform calls the clock takes, for the same reason: the gardener
// who has walked back up the garden is holding a phone that has just come back
// to the foreground.
const deviceSource: ReachabilitySource = { probe: probeReachability, watchForeground, schedule };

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
