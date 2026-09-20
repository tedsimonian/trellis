import { useSyncExternalStore } from 'react';

import { schedule, watchForeground } from './device-signals';
import { env } from './env';
import type { Reachability } from '../model/notice';
import { probeHost } from './probe-host';
import { createReachabilityWatch, type ReachabilitySource } from './reachability';

const deviceSource: ReachabilitySource = {
  probe: () => probeHost(env.EXPO_PUBLIC_SUPABASE_URL),
  watchForeground,
  schedule,
};

const appReachability = createReachabilityWatch(deviceSource);

export function useReachability(): Reachability {
  return useSyncExternalStore(appReachability.subscribe, appReachability.read);
}
