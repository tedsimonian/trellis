import { useEffect, useRef, useSyncExternalStore } from 'react';

import { now } from '../clock';
import { schedule, watchForeground } from '../device-signals';
import { logFailure } from '../log';
import { useClock } from '../use-clock';
import { createAnalytics, type Analytics, type AnalyticsSource } from './analytics';
import { analyticsConfiguration } from './configuration';
import type { AnalyticsEvent } from './events';
import type { FeatureFlag } from './flags';
import { installationName } from './installation-store';
import { readPostHogFlags, sendToPostHog } from './posthog';

/**
 * The phone half of the analytics: the real requests, the real device storage
 * and the real timer.
 *
 * The rules this file wires up are in `analytics.ts` and are tested there. This
 * is the edge, in the same shape `use-clock.ts` is the edge for the clock and
 * `use-reachability.ts` is the edge for the reachability watch: platform calls,
 * no decisions.
 *
 * **The two triggers are not written down here either.** They are the two events
 * the app's own clock already reads again on, the day turning over and the app
 * coming back to the gardener's hand, so following that clock is the whole of
 * the wiring and there is deliberately no third. See `clock.ts`.
 */

/** What the act reads as in the log, in front of whichever reason applies. */
const LOG_ACT = 'measure the product';

/** Where this build sends, read once. */
const configuration = analyticsConfiguration();

/**
 * The platform underneath the analytics.
 *
 * Both requests answer for the case where nothing was configured, which the
 * store never reaches: it queues nothing and asks nothing without a
 * configuration, so neither call is made. The answers say what would be true if
 * one were, which is that there is nowhere to send and nothing to read, and that
 * asking again would not change either.
 */
const deviceSource: AnalyticsSource = {
  configuration,
  installation: installationName,
  send: async (batch) =>
    configuration === null ? 'refused' : sendToPostHog(configuration.host, batch),
  readFlags: async (request) =>
    configuration === null ? null : readPostHogFlags(configuration.host, request),
  schedule,
  log: (reason) => {
    logFailure(LOG_ACT, reason);
  },
};

/**
 * The app's one analytics.
 *
 * At module scope on purpose, for the reason the clock is: one queue and one
 * reading of the flags for the whole app. Two screens each holding their own
 * would ask the service twice on every launch and would be free to disagree
 * about which arm of an experiment this installation is on.
 *
 * It is built whether or not this build has a key, because a store with no
 * configuration queues nothing, asks nothing and arms no timer. There is no
 * branch here to keep in step with the one in `analytics.ts`.
 */
const appAnalytics: Analytics = createAnalytics(deviceSource);

/**
 * Records one measurement.
 *
 * A plain function rather than a hook, because it is called from an event
 * handler and from an effect rather than during a render, and because nothing
 * about it re-renders anything. `logFailure` is the same shape for the same
 * reason.
 *
 * The instant is read here rather than by the caller so that no call site holds
 * a clock of its own, which is the rule the whole app keeps.
 *
 * @param event - What happened.
 */
export function recordAnalytics(event: AnalyticsEvent): void {
  appAnalytics.record(event, now());
}

/**
 * Keeps the flags current, and is what starts the analytics at all.
 *
 * Mounted once, at the top of the app. Subscribing is what tells the store
 * somebody is reading, which is what makes it read the flags for the first time;
 * the effect below is what makes it read them again.
 *
 * The reading itself is subscribed to rather than ignored so that a screen
 * holding `useFeatureFlag` is re-rendered when a flag genuinely moves, which is
 * the whole reason the store compares a fresh reading against the held one
 * instead of replacing it.
 */
export function useAnalyticsFlags(): void {
  const clock = useClock();
  useSyncExternalStore(appAnalytics.subscribe, appAnalytics.read);
  // The instant this hook has already acted on, seeded with the one it mounted
  // holding, because the first read is the store's own. Comparing instants
  // rather than counting renders is what makes the clock the only trigger:
  // React hands the same object back until the day turns over or the app
  // returns, so every render in between finds its own instant already spent.
  const acted = useRef<Date>(clock);

  useEffect(() => {
    if (acted.current === clock) return;
    acted.current = clock;
    appAnalytics.refreshFlags();
  }, [clock]);
}

/**
 * Records the app coming back into the gardener's hand.
 *
 * Mounted once, at the top of the app, above the session: an open is an open
 * whether or not anybody signs in afterwards.
 *
 * The foreground signal rather than the app's own clock, and the two are not
 * interchangeable here. The clock reads again on the app returning **and** on
 * the phone's calendar turning over, and a phone left on the kitchen table
 * overnight turns its calendar over without anybody having opened anything. So
 * this takes the platform signal directly, which is what "opened" means; it is
 * the same subscription `use-session.ts` and the clock itself already hold
 * rather than a new one.
 */
export function useAppOpened(): void {
  useEffect(() => {
    recordAnalytics({ name: 'app.opened' });
    return watchForeground(() => {
      recordAnalytics({ name: 'app.opened' });
    });
  }, []);
}

/**
 * Whether a flag is on.
 *
 * False until a reading has landed saying otherwise, which is what makes a
 * service that cannot be reached identical to a service that says no.
 *
 * @param flag - The flag.
 * @returns Whether it is on.
 */
export function useFeatureFlag(flag: FeatureFlag): boolean {
  return useSyncExternalStore(appAnalytics.subscribe, () => appAnalytics.isOn(flag));
}
