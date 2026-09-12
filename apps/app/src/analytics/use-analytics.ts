import { useEffect, useRef, useSyncExternalStore } from 'react';

import { now } from '../clock';
import { schedule, watchForeground } from '../device-signals';
import { logFailure } from '../log';
import { useClock } from '../use-clock';
import { createAnalytics, type Analytics, type AnalyticsSource } from './analytics';
import { analyticsConfiguration } from './configuration';
import type { AnalyticsEvent } from './events';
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
 * `useSyncExternalStore` rather than an effect that subscribes, which is the
 * shape `use-clock.ts` and `use-reachability.ts` already use over the same
 * broadcast: it is what starts the source on the first reader and stops it on
 * the last, so the store is never left asking about flags nobody is holding.
 * Nothing is drawn from the reading here, and re-rendering this costs nothing
 * because it draws nothing at all.
 *
 * It is also what the store's own `sameReading` is for. A fresh reading lands
 * every time the flags are asked about, and a snapshot that were a new object
 * each time would put React in a loop, so comparing rather than replacing is
 * load bearing here rather than an optimisation.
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

/*
 * There is deliberately no hook here for a screen to read a flag with.
 *
 * One was written and taken out again, because nothing calls it: the one flag
 * this product declares is `analytics.paused`, and the store reads that itself
 * rather than any surface reading it. An exported hook with no caller is an
 * answer to a question nobody has asked yet, and it would go stale in the way
 * `garden/add-entry.ts` recorded a comment going stale, by standing in for a
 * decision that has not been taken. That module went on 11 September 2026, with
 * the row it held back, so the lesson is written down here rather than pointed
 * at.
 *
 * The road to it is short and is already whole: `appAnalytics.isOn` is the
 * reading and `appAnalytics.subscribe` is the change, so the day a surface is
 * held back by a flag the edge is `useSyncExternalStore(appAnalytics.subscribe,
 * () => appAnalytics.isOn(flag))` and it arrives with the surface that needs it.
 * Which surface that is, and whether a flag should hold one back at all, is a
 * decision about the product rather than about this boundary.
 */
