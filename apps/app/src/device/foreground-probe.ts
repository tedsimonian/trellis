import { createBroadcast, type Unwatch } from './broadcast';

export interface ProbeRetry<T> {
  readonly whenAnswer: (answer: T) => boolean;
  readonly afterMs: number;
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
}

export interface ForegroundProbeSource<T> {
  readonly initial: T;
  readonly ask: () => Promise<T>;
  readonly whenAskFails: T;
  readonly watchForeground: (onForeground: () => void) => Unwatch;
  readonly retry?: ProbeRetry<T>;
}

export interface ForegroundProbe<T> {
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly read: () => T;
  readonly refresh: () => void;
}

interface RetryTimer<T> {
  readonly arm: (answer: T) => void;
  readonly cancel: () => void;
}

/**
 * Asks the source, ignoring a call while an earlier ask is still in flight.
 *
 * @param settle - Receives the answer, or the source's `whenAskFails` when the ask rejects.
 */
function askOneAtATime<T>(
  source: ForegroundProbeSource<T>,
  settle: (answer: T) => void,
): () => void {
  let asking = false;
  const land = (answer: T): void => {
    asking = false;
    settle(answer);
  };
  return () => {
    if (asking) return;
    asking = true;
    void source.ask().then(land, () => {
      land(source.whenAskFails);
    });
  };
}

function createRetryTimer<T>(retry: ProbeRetry<T> | undefined, ask: () => void): RetryTimer<T> {
  let cancelRetry: Unwatch | null = null;
  const cancel = (): void => {
    cancelRetry?.();
    cancelRetry = null;
  };
  return {
    arm: (answer) => {
      cancel();
      if (retry?.whenAnswer(answer)) cancelRetry = retry.schedule(ask, retry.afterMs);
    },
    cancel,
  };
}

/**
 * Follows an answer only the phone can give. It asks when the first follower arrives, again on each
 * return to the foreground, and on `retry` while the answer calls for it. An answer that lands after
 * the last follower has gone is dropped.
 */
export function createForegroundProbe<T>(source: ForegroundProbeSource<T>): ForegroundProbe<T> {
  let answer = source.initial;
  let unwatchForeground: Unwatch | null = null;
  let running = false;
  const followers = createBroadcast(start, stop);
  const ask = askOneAtATime(source, settle);
  const retry = createRetryTimer(source.retry, ask);

  function settle(next: T): void {
    if (!running) return;
    if (next !== answer) {
      answer = next;
      followers.tell();
    }
    retry.arm(answer);
  }

  function start(): void {
    running = true;
    unwatchForeground = source.watchForeground(ask);
    ask();
  }

  function stop(): void {
    running = false;
    unwatchForeground?.();
    unwatchForeground = null;
    retry.cancel();
  }

  return {
    subscribe: followers.subscribe,
    read: () => answer,
    refresh: () => {
      if (running) ask();
    },
  };
}
