import { useEffect, useRef, useSyncExternalStore } from 'react';

import { now } from '../device/clock';
import { schedule, watchForeground } from '../device/device-signals';
import { logFailure } from '../crash/log';
import { useClock } from '../device/use-clock';
import { createAnalytics, type Analytics, type AnalyticsSource } from './analytics';
import { analyticsConfiguration } from './configuration';
import type { AnalyticsEvent } from './events';
import { installationName } from './installation-store';
import { readSharing } from './sharing-store';
import { readPostHogFlags, sendToPostHog } from './posthog';

const LOG_ACT = 'measure the product';

const configuration = analyticsConfiguration();

const deviceSource: AnalyticsSource = {
  configuration,
  installation: installationName,
  sharing: readSharing,
  send: async (batch) =>
    configuration === null ? 'refused' : sendToPostHog(configuration.host, batch),
  readFlags: async (request) =>
    configuration === null ? null : readPostHogFlags(configuration.host, request),
  schedule,
  log: (reason) => {
    logFailure(LOG_ACT, reason);
  },
};

const appAnalytics: Analytics = createAnalytics(deviceSource);

export function recordAnalytics(event: AnalyticsEvent): void {
  appAnalytics.record(event, now());
}

export function setUsageSharing(on: boolean): void {
  appAnalytics.setSharing(on);
}

export function useAnalyticsFlags(): void {
  const clock = useClock();
  useSyncExternalStore(appAnalytics.subscribe, appAnalytics.read);
  const acted = useRef<Date>(clock);

  useEffect(() => {
    if (acted.current === clock) return;
    acted.current = clock;
    appAnalytics.refreshFlags();
  }, [clock]);
}

export function useAppOpened(): void {
  useEffect(() => {
    recordAnalytics({ name: 'app.opened' });
    return watchForeground(() => {
      recordAnalytics({ name: 'app.opened' });
    });
  }, []);
}
