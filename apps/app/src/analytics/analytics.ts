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
  readonly sharing: () => Promise<boolean>;
  readonly send: (batch: CaptureBatch) => Promise<SendOutcome>;
  readonly readFlags: (request: FlagsRequest) => Promise<unknown>;
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
  readonly log: (reason: string) => void;
}

export interface Analytics {
  readonly record: (event: AnalyticsEvent, at: Date) => void;
  readonly refreshFlags: () => void;
  readonly setSharing: (on: boolean) => void;
  readonly isOn: (flag: FeatureFlag) => boolean;
  readonly armOf: (experiment: string) => string | null;
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly read: () => FlagReading | null;
}

const PAUSED: FeatureFlag = 'analytics.paused';

const MOST_IN_ONE_BATCH = 20;

const QUIET_BEFORE_SENDING_MS = 10_000;

const MOST_HELD = 100;

const REASONS = {
  noInstallation: 'this handset has no name to be measured under',
  refused: 'the service would not take them',
  noFlags: 'no reading of the flags came back, so every flag stays off',
  outsideItsShape: 'a measurement carried a value it may not, and was dropped',
} as const;

interface PendingEvent {
  readonly event: AnalyticsEvent;
  readonly at: Date;
}

// React re-renders for ever where `useSyncExternalStore`'s snapshot is a new object on every read.
function sameReading(held: FlagReading | null, fresh: FlagReading): boolean {
  if (held === null) return false;
  const keys = Object.keys(fresh);
  if (keys.length !== Object.keys(held).length) return false;
  return keys.every(
    (key) => held[key]?.on === fresh[key]?.on && held[key]?.arm === fresh[key]?.arm,
  );
}

function newest(queue: readonly PendingEvent[]): PendingEvent[] {
  return queue.slice(Math.max(0, queue.length - MOST_HELD));
}

export function createAnalytics(
  source: AnalyticsSource,
  experiments: readonly Experiment[] = EXPERIMENTS,
): Analytics {
  const { configuration } = source;
  let asked: Promise<string | null> | null = null;
  let allowed: Promise<boolean> | null = null;
  let flags: FlagReading | null = null;
  let arms: Readonly<Record<string, string>> | null = null;
  let held: PendingEvent[] = [];
  let sending = false;
  let cancelSend: Unwatch | null = null;
  const followers = createBroadcast(start, stop);

  function named(): Promise<string | null> {
    asked ??= source.installation();
    return asked;
  }

  function mayShare(): Promise<boolean> {
    allowed ??= source.sharing();
    return allowed;
  }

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
    if (outcome === 'unreachable') held = newest([...going, ...held]);
    else if (outcome === 'refused') source.log(REASONS.refused);
  }

  async function sendNamed(key: string, installation: string): Promise<void> {
    const going = held.slice(0, MOST_IN_ONE_BATCH);
    held = held.slice(going.length);
    const items = itemsFor(going, installation);
    if (items.length === 0) return;
    const outcome = await source.send(captureBatch(key, items));
    settle(outcome, going);
    if (outcome === 'sent' && held.length > 0) armSend();
  }

  function send(): void {
    cancelSend?.();
    cancelSend = null;
    if (configuration === null || sending || held.length === 0) return;
    sending = true;
    void Promise.all([mayShare(), named()])
      .then(async ([sharing, installation]) => {
        if (!sharing) {
          held = [];
          return;
        }
        if (installation === null) {
          held = [];
          source.log(REASONS.noInstallation);
          return;
        }
        await sendNamed(configuration.key, installation);
      })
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

  function start(): void {
    refreshFlags();
  }

  function stop(): void {
    cancelSend?.();
    cancelSend = null;
  }

  function refreshFlags(): void {
    if (configuration === null) return;
    void Promise.all([mayShare(), named()]).then(async ([sharing, installation]) => {
      if (!sharing || installation === null) return;
      takeFlags(await source.readFlags(flagsRequest(configuration.key, installation)));
    });
  }

  function setSharing(on: boolean): void {
    allowed = Promise.resolve(on);
    if (on) {
      refreshFlags();
      return;
    }
    held = [];
    cancelSend?.();
    cancelSend = null;
  }

  return {
    record(event: AnalyticsEvent, at: Date): void {
      if (configuration === null || flagIsOn(flags, PAUSED)) return;
      held = newest([...held, { event, at }]);
      if (held.length >= MOST_IN_ONE_BATCH) send();
      else armSend();
    },
    refreshFlags,
    setSharing,
    isOn: (flag: FeatureFlag) => flagIsOn(flags, flag),
    armOf: (experiment: string) => arms?.[experiment] ?? null,
    subscribe: followers.subscribe,
    read: () => flags,
  };
}
