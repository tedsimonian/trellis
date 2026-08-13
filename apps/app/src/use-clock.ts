import { useSyncExternalStore } from 'react';

import { createClock, now, type Clock, type ClockSource } from './clock';
import { schedule, watchForeground } from './device-signals';

/**
 * The phone half of the clock: the real foreground signal and the real timer.
 *
 * The rule this file holds is in `clock.ts` and is tested there. This is the
 * edge, in the same shape `ambient-light.ts` is the edge for the light sensor:
 * platform calls, no decisions.
 */
const deviceSource: ClockSource = { read: now, watchForeground, schedule };

/**
 * The app's one clock.
 *
 * At module scope on purpose: one instant for the whole app is the point. Three
 * screens each holding their own reading is how the Tasks tab and the Garden tab
 * came to disagree about what day it was in a single session.
 */
const appClock: Clock = createClock(deviceSource);

/**
 * The instant every screen works from.
 *
 * Subscribing rather than reading is what makes the day roll over: the store
 * reads the clock again when the app returns to the foreground and when the
 * phone's calendar turns over, and every screen holding this hook is handed the
 * new instant at once.
 *
 * @returns The current instant, stable until it genuinely changes.
 */
export function useClock(): Date {
  return useSyncExternalStore(appClock.subscribe, appClock.read);
}
