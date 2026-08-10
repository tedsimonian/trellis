import { millisecondsUntilNextDeviceDay } from './day/calendar';

/**
 * The one place this app reads the wall clock, and the thing that keeps the
 * reading current.
 *
 * Plan section 16.2: nothing inside the engine may read a clock, because a
 * season that reads its own clock cannot be replayed and a seasonal product can
 * only be tested by replaying a season. The rule is enforced by ESLint, and the
 * carve-out is the edge: `tools/simulate/src/cli.ts` is the command line's edge
 * and this is the phone's. Everything past it takes the instant as an argument.
 *
 * `now()` is a function rather than a constant so that the edge decides when to
 * read it, and it returns an instant rather than a date so that the one
 * conversion into the gardener's calendar day happens where that conversion is
 * explained.
 *
 * A phone is not a command line, though. It is opened on Monday evening, locked,
 * and opened again on Tuesday morning with every screen still mounted, so one
 * reading per screen is not enough: the app would still be showing Monday. That
 * is what `createClock` is for. It holds one instant for the whole app, which is
 * what stops two tabs disagreeing about what day it is, and it reads again on
 * the only two events that can make the held instant wrong: the app coming back
 * to the foreground, and the phone's own calendar turning over.
 *
 * It refreshes the instant rather than only the date, because a window bar draws
 * how much of the day has gone. The stack itself does not reorder inside a day:
 * `rankOf` in `day/day.ts` ranks on window states and on whole days remaining,
 * and both of those are fixed for the whole of one calendar day.
 *
 * Everything here is pure but for `now()`. The platform half, the real
 * `AppState` and the real timer, is in `use-clock.ts`, so this file can be
 * tested without a device.
 */

/**
 * How far past the boundary the day timer aims, in milliseconds.
 *
 * A timer is allowed to fire a moment early, and one that landed a millisecond
 * before midnight would read the old day straight back and arm itself again for
 * almost no time at all. A second on the far side costs nothing a gardener can
 * see and removes that whole class of tight loop.
 */
const PAST_MIDNIGHT_MS = 1_000;

/**
 * The current instant.
 *
 * @returns Now, from the device's own clock.
 */
export function now(): Date {
  return new Date();
}

/** What a caller does to stop listening, or to cancel a call that has not come yet. */
export type Unwatch = () => void;

/** What the clock needs from the platform underneath it. */
export interface ClockSource {
  /** Reads the wall clock. */
  readonly read: () => Date;
  /**
   * Calls back each time the app comes back to the foreground.
   *
   * @param onForeground - What to do when it does.
   * @returns The way to stop listening.
   */
  readonly watchForeground: (onForeground: () => void) => Unwatch;
  /**
   * Calls back once, after a delay.
   *
   * @param onDue - What to do when the delay is up.
   * @param delayMs - How long to wait, in milliseconds.
   * @returns The way to cancel it.
   */
  readonly schedule: (onDue: () => void, delayMs: number) => Unwatch;
}

/** The app's clock, shaped as the external store React subscribes to. */
export interface Clock {
  /**
   * Follows the instant.
   *
   * @param onChange - Called each time the held instant is replaced.
   * @returns The way to stop.
   */
  readonly subscribe: (onChange: () => void) => Unwatch;
  /**
   * The instant every screen is derived from.
   *
   * The same object until it genuinely changes, which is what lets React treat
   * it as a snapshot and what makes two tabs read one instant rather than two.
   *
   * @returns The instant the app is currently working from.
   */
  readonly read: () => Date;
}

/**
 * Builds the app's clock over a platform.
 *
 * Nothing is watched and no timer is armed until somebody subscribes, and both
 * are dropped again when the last listener leaves, so the clock costs nothing
 * while nobody is reading it.
 *
 * @param source - The wall clock, the foreground signal and the timer.
 * @returns The clock.
 */
export function createClock(source: ClockSource): Clock {
  const listeners = new Set<() => void>();
  let instant = source.read();
  let unwatchForeground: Unwatch | null = null;
  let cancelDayTurn: Unwatch | null = null;

  /** Reads the clock again and tells everybody listening. */
  function refresh(): void {
    instant = source.read();
    for (const listener of [...listeners]) listener();
  }

  /** Points one timer, and only ever one, at the next turn of the calendar. */
  function armDayTurn(): void {
    cancelDayTurn?.();
    const delayMs = millisecondsUntilNextDeviceDay(instant) + PAST_MIDNIGHT_MS;
    cancelDayTurn = source.schedule(onDayTurn, delayMs);
  }

  /** Midnight, on a phone that stayed awake through it. */
  function onDayTurn(): void {
    cancelDayTurn = null;
    refresh();
    armDayTurn();
  }

  /** The app is back in the gardener's hand. */
  function onForeground(): void {
    refresh();
    // The phone may have been asleep for hours, and a timer that should have
    // fired while it was may never have. Aiming again from the fresh instant is
    // what makes the foreground the backstop for the timer rather than a
    // duplicate of it.
    armDayTurn();
  }

  /** The first listener has arrived. */
  function start(): void {
    // Nothing was following the clock while nobody was listening, so the held
    // instant is as old as the last listener's departure.
    instant = source.read();
    unwatchForeground = source.watchForeground(onForeground);
    armDayTurn();
  }

  /** The last listener has gone. */
  function stop(): void {
    unwatchForeground?.();
    unwatchForeground = null;
    cancelDayTurn?.();
    cancelDayTurn = null;
  }

  return {
    subscribe(onChange: () => void): Unwatch {
      // Started before the listener joins, so that the fresh read is never a
      // notification to somebody who has not finished subscribing.
      if (listeners.size === 0) start();
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
        if (listeners.size === 0) stop();
      };
    },
    read: () => instant,
  };
}
