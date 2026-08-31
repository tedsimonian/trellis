import { createBroadcast, type Unwatch } from '../signals';
import type { AnalyticsEvent } from './events';
import type { Experiment, FeatureFlag, FlagReading, FlagsRequest } from './flags';
import { EXPERIMENTS, armsIn, flagIsOn, flagReadingFrom, flagsRequest } from './flags';
import type { CaptureBatch, CaptureItem } from './payload';
import { captureBatch, captureItem } from './payload';

/**
 * The whole of what this product does with a measurement, decided here and
 * carried out by an edge.
 *
 * The shape every followed answer in this app already has: a pure module that
 * takes the platform as an argument, and a thin edge that supplies the real one.
 * `reachability.ts` beside `use-reachability.ts` is the same file pair, and it
 * is the same reason: what matters here is what happens on a phone with no
 * signal, standing at the bottom of a garden, and none of that can be driven
 * from a test with a device in the way.
 *
 * **A build with no key configured is the ordinary state and does nothing at
 * all.** Every build there has ever been is in it, because no key has been
 * recorded yet. So it is the case this file is written around rather than a
 * fallback: with no configuration nothing is queued, nothing is asked, no timer
 * is armed and every flag is off, which is exactly how the product behaved
 * before any of this existed.
 *
 * **Nothing here throws and nothing reaches a screen.** A service that is out of
 * reach, a key the service refuses and an answer that does not parse are all
 * expected outcomes rather than failures, and each ends at `log.ts`. The
 * gardener is never told the product could not measure itself, because that is a
 * sentence about this repository rather than about their garden.
 *
 * **A measurement is not an answer.** `record/outbox.ts` keeps what the gardener
 * told the product until the account has it, because losing one loses their
 * work. Nothing here deserves that: a measurement is held in memory, survives a
 * walk to the bottom of the garden, and does not survive the app being closed.
 * Making it durable would mean a device key, a migration for it and a deletion
 * story, all to slightly improve a count.
 */

/** Where the measurements go, once somebody has recorded a key. */
export interface AnalyticsConfiguration {
  /** The public project key, which ships inside the installed app. */
  readonly key: string;
  /** The service's own address, with no trailing slash. */
  readonly host: string;
}

/** What one send came to. */
export type SendOutcome =
  /** It landed. */
  | 'sent'
  /**
   * The service answered and would not take it.
   *
   * A key that is not this project's is the case that matters, and asking again
   * gets the same answer, so the batch is dropped rather than retried. This is
   * the same reading `record/send.ts` makes of a refusal against an outage.
   */
  | 'refused'
  /** Nothing came back, so it is worth trying again. */
  | 'unreachable';

/** What the analytics needs from the platform underneath it. */
export interface AnalyticsSource {
  /** Where to send, or null where nobody has recorded a key. */
  readonly configuration: AnalyticsConfiguration | null;
  /**
   * The name this installation is measured under.
   *
   * Asked for at most once. It never rejects: a device that could not answer
   * resolves null, and nothing is sent at all after that.
   */
  readonly installation: () => Promise<string | null>;
  /**
   * Sends one batch.
   *
   * @param batch - The measurements.
   * @returns What it came to. It never rejects.
   */
  readonly send: (batch: CaptureBatch) => Promise<SendOutcome>;
  /**
   * Asks what the flags say.
   *
   * @param request - What to ask.
   * @returns The decoded answer, or null where none came back. It never rejects.
   */
  readonly readFlags: (request: FlagsRequest) => Promise<unknown>;
  /**
   * Calls back once, after a delay.
   *
   * @param onDue - What to do when the delay is up.
   * @param delayMs - How long to wait, in milliseconds.
   * @returns The way to cancel it.
   */
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
  /**
   * Writes a reason nobody on a screen will ever read.
   *
   * @param reason - What happened.
   */
  readonly log: (reason: string) => void;
}

/** The analytics, shaped as the external store React subscribes to. */
export interface Analytics {
  /**
   * Records one measurement.
   *
   * @param event - What happened.
   * @param at - When, taken from the app's own clock by the edge.
   */
  readonly record: (event: AnalyticsEvent, at: Date) => void;
  /** Asks the service what the flags say now. */
  readonly refreshFlags: () => void;
  /**
   * Whether a flag is on.
   *
   * @param flag - The flag.
   * @returns False until a reading has landed saying otherwise.
   */
  readonly isOn: (flag: FeatureFlag) => boolean;
  /**
   * Which arm of an experiment this installation was served.
   *
   * @param experiment - The experiment's key.
   * @returns The arm, or null where none was served.
   */
  readonly armOf: (experiment: string) => string | null;
  /**
   * Follows the flags.
   *
   * @param onChange - Called each time a reading changes what a flag says.
   * @returns The way to stop.
   */
  readonly subscribe: (onChange: () => void) => Unwatch;
  /**
   * What the flags said the last time one was read.
   *
   * The snapshot React subscribes to. It is the same object until a reading
   * changes something, which is what `sameReading` is for.
   *
   * @returns The reading, or null before one has landed.
   */
  readonly read: () => FlagReading | null;
}

/**
 * The flag that stops the product measuring itself.
 *
 * Read here rather than by any screen, which is what makes it a switch somebody
 * can throw between builds rather than a decision this repository took. Off is
 * normal, because a flag that could not be read is off.
 */
const PAUSED: FeatureFlag = 'analytics.paused';

/**
 * How many measurements go in one send.
 *
 * Twenty, which is the batch the service's own clients use, so the size of a
 * request this endpoint is asked to take is the size it is already used to.
 *
 * Exported so `analytics.test.ts` reads it rather than restating it, which is
 * the rule every figure in this repository is held to.
 */
export const MOST_IN_ONE_BATCH = 20;

/**
 * How long a measurement waits for company before it is sent, in milliseconds.
 *
 * Ten seconds. A measurement is worth nothing in a hurry, and a request per
 * press on a phone with a radio to wake is the one way something that draws
 * nothing could still cost a gardener battery. Anything recorded inside the
 * window travels with it for free.
 */
const QUIET_BEFORE_SENDING_MS = 10_000;

/**
 * How many measurements are held at once.
 *
 * A hundred, which is five full batches. A phone with no signal for an afternoon
 * keeps everything; a phone with none for a week keeps the most recent hundred
 * and drops the oldest, because a queue that only grows is a memory leak with a
 * respectable name on it.
 *
 * Exported for the reason the batch size above is.
 */
export const MOST_HELD = 100;

/**
 * The reasons this file can give the log.
 *
 * Each is a fixed phrase this module owns, in the shape `logFailure` takes: the
 * act is supplied by the edge and the reason is one of these. None carries a
 * value read off anything, because a reason built out of an answer is a way for
 * something the product was told to reach a place nobody audits.
 */
const REASONS = {
  /** The device could not name this installation, so nothing can be sent at all. */
  noInstallation: 'this handset has no name to be measured under',
  /** The service answered and would not take a batch, so asking again is pointless. */
  refused: 'the service would not take them',
  /** No reading of the flags came back, or one came back that did not parse. */
  noFlags: 'no reading of the flags came back, so every flag stays off',
  /** A measurement carried a value outside its own declared shape. */
  outsideItsShape: 'a measurement carried a value it may not, and was dropped',
} as const;

/** One measurement, waiting for the installation's name and for company. */
interface PendingEvent {
  readonly event: AnalyticsEvent;
  readonly at: Date;
}

/**
 * Whether two readings say the same thing about the same flags.
 *
 * A fresh reading lands every time the flags are asked about, and `read` is the
 * snapshot `useSyncExternalStore` holds, which has to be the same object until
 * something really moves or React re-renders for ever. So comparing rather than
 * replacing is load bearing rather than an optimisation, and the same comparison
 * is what stops a screen that does read a flag re-rendering on the app coming
 * back to the gardener's hand and again when the day turns over, having learnt
 * nothing.
 *
 * @param held - What is held, or null before anything has landed.
 * @param fresh - What just came back.
 * @returns True where nothing a caller can read has moved.
 */
function sameReading(held: FlagReading | null, fresh: FlagReading): boolean {
  if (held === null) return false;
  const keys = Object.keys(fresh);
  if (keys.length !== Object.keys(held).length) return false;
  return keys.every(
    (key) => held[key]?.on === fresh[key]?.on && held[key]?.arm === fresh[key]?.arm,
  );
}

/**
 * The newest of a queue, dropping the oldest where it has grown past the cap.
 *
 * @param queue - The queue.
 * @returns At most `MOST_HELD` of it.
 */
function newest(queue: readonly PendingEvent[]): PendingEvent[] {
  return queue.slice(Math.max(0, queue.length - MOST_HELD));
}

/**
 * Builds the app's analytics over a platform.
 *
 * @param source - Where to send, how to name this installation, and the timer.
 * @param experiments - Every experiment being run. An argument rather than a
 *        lookup, which is the shape `entitlements.ts` uses for the same reason:
 *        a test drives the real functions with a table of its own.
 * @returns The analytics.
 */
export function createAnalytics(
  source: AnalyticsSource,
  experiments: readonly Experiment[] = EXPERIMENTS,
): Analytics {
  const { configuration } = source;
  let asked: Promise<string | null> | null = null;
  let flags: FlagReading | null = null;
  let arms: Readonly<Record<string, string>> | null = null;
  let held: PendingEvent[] = [];
  let sending = false;
  let cancelSend: Unwatch | null = null;
  const followers = createBroadcast(start, stop);

  /** The installation's name, asked for once however many callers want it. */
  function named(): Promise<string | null> {
    asked ??= source.installation();
    return asked;
  }

  /** Points one timer, and only ever one, at the next send. */
  function armSend(): void {
    // Deliberately not reset by each new measurement. A steady trickle would
    // otherwise push the send back for as long as it lasted, so this is a floor
    // under how often a request goes out rather than a wait for quiet.
    cancelSend ??= source.schedule(send, QUIET_BEFORE_SENDING_MS);
  }

  /** Turns as many held measurements as will go into what the wire takes. */
  function itemsFor(going: readonly PendingEvent[], installation: string): CaptureItem[] {
    const items: CaptureItem[] = [];
    for (const pending of going) {
      const item = captureItem(pending.event, pending.at, installation, arms ?? {});
      if (item === null) source.log(REASONS.outsideItsShape);
      else items.push(item);
    }
    return items;
  }

  /** Decides what a send's outcome means for the measurements it carried. */
  function settle(outcome: SendOutcome, going: readonly PendingEvent[]): void {
    if (outcome === 'unreachable') held = newest([...going, ...held]);
    else if (outcome === 'refused') source.log(REASONS.refused);
  }

  /** Sends one batch, once the installation has a name. */
  async function sendNamed(key: string, installation: string): Promise<void> {
    const going = held.slice(0, MOST_IN_ONE_BATCH);
    held = held.slice(going.length);
    const items = itemsFor(going, installation);
    if (items.length === 0) return;
    const outcome = await source.send(captureBatch(key, items));
    settle(outcome, going);
    // A batch that landed on a backlog gets the next one its own turn, on the
    // same cadence, so a phone that has been out of signal drains rather than
    // waiting for a measurement it may not take for hours.
    //
    // Deliberately only where it landed. A send that did not is a phone with no
    // signal, and asking again every ten seconds for as long as that lasts is
    // the tight loop `reachability.ts` already refuses to write: the queue waits
    // for the next measurement instead, which is the next time anything happened
    // worth sending anyway.
    if (outcome === 'sent' && held.length > 0) armSend();
  }

  /** Sends what is held, and stops holding it. */
  function send(): void {
    cancelSend?.();
    cancelSend = null;
    if (configuration === null || sending || held.length === 0) return;
    sending = true;
    void named()
      .then(async (installation) => {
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

  /** Takes a flags answer, or says why there is not one. */
  function takeFlags(raw: unknown): void {
    const reading = flagReadingFrom(raw);
    if (reading === null) {
      source.log(REASONS.noFlags);
      return;
    }
    // Settled by the first reading that lands and never moved again, so a screen
    // cannot change under somebody halfway through a flow. The flags themselves
    // do move, which is what makes the switch above a switch.
    arms ??= armsIn(reading, experiments);
    if (sameReading(flags, reading)) return;
    flags = reading;
    followers.tell();
  }

  /** The first listener has arrived. */
  function start(): void {
    refreshFlags();
  }

  /** The last listener has gone. */
  function stop(): void {
    cancelSend?.();
    cancelSend = null;
  }

  /** Asks the service what the flags say now. */
  function refreshFlags(): void {
    if (configuration === null) return;
    void named().then(async (installation) => {
      if (installation === null) return;
      takeFlags(await source.readFlags(flagsRequest(configuration.key, installation)));
    });
  }

  return {
    record(event: AnalyticsEvent, at: Date): void {
      // The two ways this product measures nothing: nobody has recorded a key,
      // and somebody has thrown the switch. Both leave every path below cold.
      if (configuration === null || flagIsOn(flags, PAUSED)) return;
      held = newest([...held, { event, at }]);
      if (held.length >= MOST_IN_ONE_BATCH) send();
      else armSend();
    },
    refreshFlags,
    isOn: (flag: FeatureFlag) => flagIsOn(flags, flag),
    armOf: (experiment: string) => arms?.[experiment] ?? null,
    subscribe: followers.subscribe,
    read: () => flags,
  };
}
