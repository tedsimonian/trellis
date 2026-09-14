import { useSyncExternalStore } from 'react';

import { createClock, now, type Clock, type ClockSource } from './clock';
import { schedule, watchForeground } from './device-signals';

const deviceSource: ClockSource = { read: now, watchForeground, schedule };

const appClock: Clock = createClock(deviceSource);

export function useClock(): Date {
  return useSyncExternalStore(appClock.subscribe, appClock.read);
}
