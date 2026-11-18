import { useSyncExternalStore } from 'react';

import { watchForeground } from './app-state';
import { schedule } from './schedule';
import { env } from './env';
import { createForegroundProbe } from './foreground-probe';
import type { Reachability } from '../model/notice';
import { probeHost } from './probe-host';

const RETRY_WHILE_UNREACHABLE_MS = 30_000;

const appReachability = createForegroundProbe<Reachability>({
  initial: 'unknown',
  ask: () => probeHost(env.EXPO_PUBLIC_SUPABASE_URL),
  whenAskFails: 'unreachable',
  watchForeground,
  retry: {
    whenAnswer: (reachability) => reachability === 'unreachable',
    afterMs: RETRY_WHILE_UNREACHABLE_MS,
    schedule,
  },
});

export function useReachability(): Reachability {
  return useSyncExternalStore(appReachability.subscribe, appReachability.read);
}
