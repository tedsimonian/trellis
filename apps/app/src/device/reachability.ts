import type { Reachability } from '../model/notice';
import { createBroadcast, type Unwatch } from './signals';

const RETRY_WHILE_UNREACHABLE_MS = 30_000;

export interface ReachabilitySource {
  readonly probe: () => Promise<Reachability>;
  readonly watchForeground: (onForeground: () => void) => Unwatch;
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
}

export interface ReachabilityWatch {
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly read: () => Reachability;
}

export function createReachabilityWatch(source: ReachabilitySource): ReachabilityWatch {
  let reachability: Reachability = 'unknown';
  let unwatchForeground: Unwatch | null = null;
  let cancelRetry: Unwatch | null = null;
  let asking = false;
  let running = false;
  const followers = createBroadcast(start, stop);

  function settle(answer: Reachability): void {
    asking = false;
    if (!running) return;
    if (answer !== reachability) {
      reachability = answer;
      followers.tell();
    }
    armRetry();
  }

  function ask(): void {
    if (asking) return;
    asking = true;
    void source.probe().then(settle, () => {
      settle('unreachable');
    });
  }

  function armRetry(): void {
    cancelRetry?.();
    cancelRetry =
      reachability === 'unreachable' ? source.schedule(ask, RETRY_WHILE_UNREACHABLE_MS) : null;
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
    cancelRetry?.();
    cancelRetry = null;
  }

  return { subscribe: followers.subscribe, read: () => reachability };
}
