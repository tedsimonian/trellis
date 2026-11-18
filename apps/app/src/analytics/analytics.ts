import { createBroadcast, type Unwatch } from '../device/broadcast';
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

type Arms = Readonly<Record<string, string>>;

interface PendingEvent {
  readonly event: AnalyticsEvent;
  readonly at: Date;
}

interface BatchStamp {
  readonly key: string;
  readonly installation: string;
  readonly arms: Arms;
}

interface EventQueue {
  readonly add: (pending: PendingEvent) => number;
  readonly takeBatch: () => readonly PendingEvent[];
  readonly putBack: (going: readonly PendingEvent[]) => void;
  readonly clear: () => void;
  readonly size: () => number;
}

interface EventSenderInput {
  readonly source: AnalyticsSource;
  readonly queue: EventQueue;
  readonly armsNow: () => Arms;
}

interface EventSender {
  readonly send: () => void;
  readonly armSend: () => void;
  readonly stop: () => void;
}

interface SendTimer {
  readonly arm: () => void;
  readonly cancel: () => void;
}

interface FlagWatchInput {
  readonly source: AnalyticsSource;
  readonly experiments: readonly Experiment[];
  readonly onUnwatched: () => void;
}

interface FlagWatch {
  readonly refresh: () => void;
  readonly read: () => FlagReading | null;
  readonly arms: () => Arms | null;
  readonly subscribe: (onChange: () => void) => Unwatch;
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

/**
 * Shapes the events going out into one batch, logging each event that may not be sent.
 *
 * @returns null when no event in `going` may be sent.
 */
function batchOf(
  going: readonly PendingEvent[],
  stamp: BatchStamp,
  log: (reason: string) => void,
): CaptureBatch | null {
  const items: CaptureItem[] = [];
  for (const pending of going) {
    const item = captureItem(pending.event, pending.at, stamp.installation, stamp.arms);
    if (item === null) log(REASONS.outsideItsShape);
    else items.push(item);
  }
  return items.length === 0 ? null : captureBatch(stamp.key, items);
}

function createEventQueue(): EventQueue {
  let queued: PendingEvent[] = [];
  return {
    add: (pending) => {
      queued = newest([...queued, pending]);
      return queued.length;
    },
    takeBatch: () => {
      const going = queued.slice(0, MOST_IN_ONE_BATCH);
      queued = queued.slice(going.length);
      return going;
    },
    putBack: (going) => {
      queued = newest([...going, ...queued]);
    },
    clear: () => {
      queued = [];
    },
    size: () => queued.length,
  };
}

function createSendTimer(source: AnalyticsSource, onDue: () => void): SendTimer {
  let cancelSend: Unwatch | null = null;
  return {
    arm: () => {
      cancelSend ??= source.schedule(onDue, QUIET_BEFORE_SENDING_MS);
    },
    cancel: () => {
      cancelSend?.();
      cancelSend = null;
    },
  };
}

function settle(
  outcome: SendOutcome,
  going: readonly PendingEvent[],
  input: EventSenderInput,
): void {
  if (outcome === 'unreachable') input.queue.putBack(going);
  else if (outcome === 'refused') input.source.log(REASONS.refused);
}

/**
 * Sends the queued events one round at a time. A round sends one batch, and while events still
 * wait after a sent batch, the next round follows the quiet spell.
 */
function createEventSender(input: EventSenderInput): EventSender {
  const { source, queue, armsNow } = input;
  const { configuration } = source;
  const timer = createSendTimer(source, send);
  let sending = false;

  async function sendNamed(key: string, installation: string): Promise<void> {
    const going = queue.takeBatch();
    const batch = batchOf(going, { key, installation, arms: armsNow() }, source.log);
    if (batch === null) return;
    const outcome = await source.send(batch);
    settle(outcome, going, input);
    if (outcome === 'sent' && queue.size() > 0) timer.arm();
  }

  async function sendAs(installation: string | null, key: string): Promise<void> {
    if (installation !== null) return sendNamed(key, installation);
    queue.clear();
    source.log(REASONS.noInstallation);
  }

  function send(): void {
    timer.cancel();
    if (configuration === null || sending || queue.size() === 0) return;
    sending = true;
    void source
      .installation()
      .then((installation) => sendAs(installation, configuration.key))
      .finally(() => {
        sending = false;
      });
  }

  return { send, armSend: timer.arm, stop: timer.cancel };
}

function createFlagWatch({ source, experiments, onUnwatched }: FlagWatchInput): FlagWatch {
  const { configuration } = source;
  let flags: FlagReading | null = null;
  let arms: Arms | null = null;
  const followers = createBroadcast(refresh, onUnwatched);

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

  function refresh(): void {
    if (configuration === null) return;
    void source.installation().then(async (installation) => {
      if (installation === null) return;
      takeFlags(await source.readFlags(flagsRequest(configuration.key, installation)));
    });
  }

  return { refresh, read: () => flags, arms: () => arms, subscribe: followers.subscribe };
}

/**
 * Queues measured events and watches the feature flags. The send timer stops when the last
 * follower of the flags leaves.
 */
export function createAnalytics(
  source: AnalyticsSource,
  experiments: readonly Experiment[] = EXPERIMENTS,
): Analytics {
  const { configuration } = source;
  const queue = createEventQueue();
  const sender = createEventSender({ source, queue, armsNow: () => flagWatch.arms() ?? {} });
  const flagWatch = createFlagWatch({ source, experiments, onUnwatched: sender.stop });
  return {
    record(event: AnalyticsEvent, at: Date): void {
      if (configuration === null || flagIsOn(flagWatch.read(), PAUSED)) return;
      if (queue.add({ event, at }) >= MOST_IN_ONE_BATCH) sender.send();
      else sender.armSend();
    },
    refreshFlags: flagWatch.refresh,
    forget(): void {
      queue.clear();
      sender.stop();
    },
    isOn: (flag: FeatureFlag) => flagIsOn(flagWatch.read(), flag),
    armOf: (experiment: string) => flagWatch.arms()?.[experiment] ?? null,
    subscribe: flagWatch.subscribe,
    read: flagWatch.read,
  };
}
