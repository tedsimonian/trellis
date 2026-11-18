import { useSyncExternalStore } from 'react';

import type { DeviceInstant } from '../model/calendar';
import { createClock, now, type Clock, type ClockSource } from './clock';
import { watchForeground } from './app-state';
import { schedule } from './schedule';

const deviceSource: ClockSource = { read: now, watchForeground, schedule };

const appClock: Clock = createClock(deviceSource);

export function useClock(): DeviceInstant {
  return useSyncExternalStore(appClock.subscribe, appClock.read);
}
