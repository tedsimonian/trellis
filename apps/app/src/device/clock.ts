import { millisecondsUntilNextDeviceDay } from '../model/calendar';
import { createBroadcast, type Unwatch } from './signals';

const PAST_MIDNIGHT_MS = 1_000;

export function now(): Date {
  return new Date();
}

export interface ClockSource {
  readonly read: () => Date;
  readonly watchForeground: (onForeground: () => void) => Unwatch;
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
}

export interface Clock {
  readonly subscribe: (onChange: () => void) => Unwatch;
  readonly read: () => Date;
}

/**
 * Holds the instant the app reads, refreshed at each device midnight and each return to the
 * foreground. The midnight timer is armed again on the foreground, because a JavaScript timer does
 * not run while the app is in the background.
 */
export function createClock(source: ClockSource): Clock {
  let instant = source.read();
  let unwatchForeground: Unwatch | null = null;
  let cancelDayTurn: Unwatch | null = null;
  const followers = createBroadcast(start, stop);

  function refresh(): void {
    instant = source.read();
    followers.tell();
  }

  function armDayTurn(): void {
    cancelDayTurn?.();
    const delayMs = millisecondsUntilNextDeviceDay(instant) + PAST_MIDNIGHT_MS;
    cancelDayTurn = source.schedule(onDayTurn, delayMs);
  }

  function onDayTurn(): void {
    cancelDayTurn = null;
    refresh();
    armDayTurn();
  }

  function onForeground(): void {
    refresh();
    // JavaScript timers do not run while the app is in the background, so a timer that should have fired while the phone slept may never have.
    armDayTurn();
  }

  function start(): void {
    instant = source.read();
    unwatchForeground = source.watchForeground(onForeground);
    armDayTurn();
  }

  function stop(): void {
    unwatchForeground?.();
    unwatchForeground = null;
    cancelDayTurn?.();
    cancelDayTurn = null;
  }

  return { subscribe: followers.subscribe, read: () => instant };
}
