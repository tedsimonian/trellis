import { createBroadcast, type Unwatch } from '../device/signals';
import type { AnalyticsEvent } from './events';
import type { Experiment, FeatureFlag, FlagReading, FlagsRequest } from './flags';
import { EXPERIMENTS, armsIn, flagIsOn, flagReadingFrom, flagsRequest } from './flags';
import type { CaptureBatch, CaptureItem } from './payload';
import { captureBatch, captureItem } from './payload';

export interface AnalyticsConfiguration {
  readonly key: string;
  readonly host: string;
}

export type SendOutcome = 'sent' | 'refused' | 'unreachable';

export interface AnalyticsSource {
  readonly configuration: AnalyticsConfiguration | null;
  readonly installation: () => Promise<string | null>;
  readonly send: (batch: CaptureBatch) => Promise<SendOutcome>;
  readonly readFlags: (request: FlagsRequest) => Promise<unknown>;
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
  readonly log: (reason: string) => void;
}

export interface Analytics {
  readonly record: (event: AnalyticsEvent, at: Date) => void;
  readonly refreshFlags: () => void;
  readonly forget: () => void;
  readonly isOn: (flag: FeatureFlag) => boolean;
  readonly armOf: (experiment: string) => string | null;
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly read: () => FlagReading | null;
}

const PAUSED: FeatureFlag = 'analytics.paused';

const MOST_IN_ONE_BATCH = 20;

const QUIET_BEFORE_SENDING_MS = 10_000;

const MOST_QUEUED = 100;

const REASONS = {
  noInstallation:
    'this handset has no name to be measured under, or its gardener turned measuring off',
  refused: 'the service would not take them',
  noFlags: 'no reading of the flags came back, so every flag stays off',
  outsideItsShape: 'a measurement carried a value it may not, and was dropped',
} as const;

interface PendingEvent {
  readonly event: AnalyticsEvent;
  readonly at: Date;
}

/**
 * Tells whether a fresh flag reading holds what the last one does, so the last object is kept:
 * React re-renders for ever when `useSyncExternalStore` gets a new snapshot on every read.
 */
function sameReading(last: FlagReading | null, fresh: FlagReading): boolean {
  if (last === null) return false;
  const keys = Object.keys(fresh);
  if (keys.length !== Object.keys(last).length) return false;
  return keys.every(
    (key) => last[key]?.on === fresh[key]?.on && last[key]?.arm === fresh[key]?.arm,
  );
}

function newest(queue: readonly PendingEvent[]): PendingEvent[] {
  return queue.slice(Math.max(0, queue.length - MOST_QUEUED));
}

export function createAnalytics(
  source: AnalyticsSource,
  experiments: readonly Experiment[] = EXPERIMENTS,
): Analytics {
  const { configuration } = source;
  let flags: FlagReading | null = null;
  let arms: Readonly<Record<string, string>> | null = null;
  let queued: PendingEvent[] = [];
  let sending = false;
  let cancelSend: Unwatch | null = null;
  const followers = createBroadcast(refreshFlags, stop);

  function armSend(): void {
    cancelSend ??= source.schedule(send, QUIET_BEFORE_SENDING_MS);
  }

  function itemsFor(going: readonly PendingEvent[], installation: string): CaptureItem[] {
    const items: CaptureItem[] = [];
    for (const pending of going) {
      const item = captureItem(pending.event, pending.at, installation, arms ?? {});
      if (item === null) source.log(REASONS.outsideItsShape);
      else items.push(item);
    }
    return items;
  }

  function settle(outcome: SendOutcome, going: readonly PendingEvent[]): void {
    if (outcome === 'unreachable') queued = newest([...going, ...queued]);
    else if (outcome === 'refused') source.log(REASONS.refused);
  }

  async function sendNamed(key: string, installation: string): Promise<void> {
    const going = queued.slice(0, MOST_IN_ONE_BATCH);
    queued = queued.slice(going.length);
    const items = itemsFor(going, installation);
    if (items.length === 0) return;
    const outcome = await source.send(captureBatch(key, items));
    settle(outcome, going);
    if (outcome === 'sent' && queued.length > 0) armSend();
  }

  async function sendAs(installation: string | null, key: string): Promise<void> {
    if (installation !== null) return sendNamed(key, installation);
    queued = [];
    source.log(REASONS.noInstallation);
  }

  function send(): void {
    cancelSend?.();
    cancelSend = null;
    if (configuration === null || sending || queued.length === 0) return;
    sending = true;
    void source
      .installation()
      .then((installation) => sendAs(installation, configuration.key))
      .finally(() => {
        sending = false;
      });
  }

  function takeFlags(raw: unknown): void {
    const reading = flagReadingFrom(raw);
    if (reading === null) {
      source.log(REASONS.noFlags);
      return;
    }
    arms ??= armsIn(reading, experiments);
    if (sameReading(flags, reading)) return;
    flags = reading;
    followers.tell();
  }

  function stop(): void {
    cancelSend?.();
    cancelSend = null;
  }

  function refreshFlags(): void {
    if (configuration === null) return;
    void source.installation().then(async (installation) => {
      if (installation === null) return;
      takeFlags(await source.readFlags(flagsRequest(configuration.key, installation)));
    });
  }

  return {
    record(event: AnalyticsEvent, at: Date): void {
      if (configuration === null || flagIsOn(flags, PAUSED)) return;
      queued = newest([...queued, { event, at }]);
      if (queued.length >= MOST_IN_ONE_BATCH) send();
      else armSend();
    },
    refreshFlags,
    forget(): void {
      queued = [];
      stop();
    },
    isOn: (flag: FeatureFlag) => flagIsOn(flags, flag),
    armOf: (experiment: string) => arms?.[experiment] ?? null,
    subscribe: followers.subscribe,
    read: () => flags,
  };
}
