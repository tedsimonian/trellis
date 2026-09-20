import { createBroadcast, type Unwatch } from '../device/signals';
import type { PermissionState } from './asking';

export interface PermissionSource {
  readonly read: () => Promise<PermissionState>;
  readonly watchForeground: (onForeground: () => void) => Unwatch;
}

export interface PermissionWatch {
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly read: () => PermissionState;
  readonly refresh: () => void;
}

export function createPermissionWatch(source: PermissionSource): PermissionWatch {
  let permission: PermissionState = 'unknown';
  let unwatchForeground: Unwatch | null = null;
  let asking = false;
  let running = false;
  const followers = createBroadcast(start, stop);

  function settle(answer: PermissionState): void {
    asking = false;
    if (!running || answer === permission) return;
    permission = answer;
    followers.tell();
  }

  function ask(): void {
    if (asking) return;
    asking = true;
    void source.read().then(settle, () => {
      settle('denied');
    });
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
  }

  return {
    subscribe: followers.subscribe,
    read: () => permission,
    refresh: () => {
      if (running) ask();
    },
  };
}

export function notificationsAreOn(permission: PermissionState): boolean {
  return permission === 'granted';
}
