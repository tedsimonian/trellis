import { describe, expect, it } from 'vitest';

import { createClock, type ClockSource } from './clock';
import type { Unwatch } from './signals';
import { deviceDateOf, millisecondsUntilNextDeviceDay } from './day/calendar';

/**
 * A pending call the fake source has been asked for.
 *
 * Held rather than run, so a test decides when the phone's calendar turns over.
 */
interface PendingCall {
  readonly onDue: () => void;
  readonly delayMs: number;
  cancelled: boolean;
}

/** The fake platform, plus the handles a test drives it by. */
interface FakePlatform {
  readonly source: ClockSource;
  /** Moves the fake wall clock forward. */
  readonly pass: (milliseconds: number) => void;
  /** Brings the app back to the foreground, as `AppState` would. */
  readonly foreground: () => void;
  /** The one call still waiting, or null when the clock has armed nothing. */
  readonly pending: () => PendingCall | null;
  /** Runs the waiting call, having first moved the clock to the moment it is due. */
  readonly fireDue: () => void;
  /** How many foreground watchers have been asked for and not stopped. */
  readonly watching: () => number;
  /** Every call ever armed, cancelled ones included. */
  readonly armed: () => readonly PendingCall[];
}

/**
 * A platform under the clock's control rather than the machine's.
 *
 * @param start - The instant the fake wall clock begins at.
 * @returns The source and the handles that drive it.
 */
function fakePlatform(start: Date): FakePlatform {
  let instant = start;
  let watchers = 0;
  const foregrounds = new Set<() => void>();
  const calls: PendingCall[] = [];

  const live = (): PendingCall | null => calls.find((call) => !call.cancelled) ?? null;

  const source: ClockSource = {
    read: () => new Date(instant.getTime()),
    watchForeground: (onForeground: () => void): Unwatch => {
      watchers += 1;
      foregrounds.add(onForeground);
      return () => {
        watchers -= 1;
        foregrounds.delete(onForeground);
      };
    },
    schedule: (onDue: () => void, delayMs: number): Unwatch => {
      const call: PendingCall = { onDue, delayMs, cancelled: false };
      calls.push(call);
      return () => {
        call.cancelled = true;
      };
    },
  };

  return {
    source,
    pass: (milliseconds: number) => {
      instant = new Date(instant.getTime() + milliseconds);
    },
    foreground: () => {
      for (const onForeground of [...foregrounds]) onForeground();
    },
    pending: live,
    fireDue: () => {
      const call = live();
      if (call === null) throw new Error('nothing is armed');
      instant = new Date(instant.getTime() + call.delayMs);
      call.cancelled = true;
      call.onDue();
    },
    watching: () => watchers,
    armed: () => calls,
  };
}

/** An evening late enough that any wait for midnight is short. */
function evening(): Date {
  return new Date(2026, 7, 10, 22, 30, 0);
}

/** Twelve hours, which is a night in the drawer between two openings of the app. */
const OVERNIGHT_MS = 12 * 60 * 60 * 1000;

describe('the clock while nobody is reading it', () => {
  it('watches nothing and arms nothing', () => {
    const platform = fakePlatform(evening());
    createClock(platform.source);

    expect(platform.watching()).toBe(0);
    expect(platform.pending()).toBeNull();
  });

  it('reads the clock again when somebody comes back to it', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);

    const stop = clock.subscribe(() => undefined);
    stop();
    platform.pass(OVERNIGHT_MS);
    clock.subscribe(() => undefined);

    expect(deviceDateOf(clock.read())).toBe('2026-08-11');
  });
});

describe('the app coming back to the foreground', () => {
  it('reads the clock again, so a night in the drawer moves the day on', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);
    expect(deviceDateOf(clock.read())).toBe('2026-08-10');

    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    expect(deviceDateOf(clock.read())).toBe('2026-08-11');
  });

  it('tells every listener once', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    let told = 0;
    clock.subscribe(() => {
      told += 1;
    });

    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    expect(told).toBe(1);
  });

  it('leaves one call armed and not two, because the old one is cancelled', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);

    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    expect(platform.armed()).toHaveLength(2);
    expect(platform.armed().filter((call) => !call.cancelled)).toHaveLength(1);
  });

  it('aims the next call at the next midnight after the instant it just read', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);

    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    const waited = platform.pending()?.delayMs ?? 0;
    expect(waited).toBeGreaterThan(millisecondsUntilNextDeviceDay(clock.read()));
  });
});

describe('the phone turning its own calendar over', () => {
  it('waits for midnight rather than polling', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);

    const waited = platform.pending()?.delayMs ?? 0;
    expect(waited).toBeGreaterThan(millisecondsUntilNextDeviceDay(evening()));
    expect(waited).toBeLessThan(millisecondsUntilNextDeviceDay(evening()) + OVERNIGHT_MS);
  });

  it('moves the day on without anybody touching the phone', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    let told = 0;
    clock.subscribe(() => {
      told += 1;
    });

    platform.fireDue();

    expect(deviceDateOf(clock.read())).toBe('2026-08-11');
    expect(told).toBe(1);
  });

  it('lands past midnight rather than a moment before it, so it cannot loop', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);

    platform.fireDue();

    expect(millisecondsUntilNextDeviceDay(clock.read())).toBeGreaterThan(0);
  });

  it('arms itself again for the following midnight, and only once', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);

    platform.fireDue();
    platform.fireDue();

    expect(deviceDateOf(clock.read())).toBe('2026-08-12');
    expect(platform.armed().filter((call) => !call.cancelled)).toHaveLength(1);
  });
});

describe('one instant for the whole app', () => {
  it('hands all three screens the same object, whenever each of them mounted', () => {
    // Tasks mounts at start-up, Garden the first time that tab is opened, and
    // the diary later still. Three separate mount moments, one instant.
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);

    clock.subscribe(() => undefined);
    const day = clock.read();
    platform.pass(OVERNIGHT_MS);
    clock.subscribe(() => undefined);
    const garden = clock.read();
    platform.pass(OVERNIGHT_MS);
    clock.subscribe(() => undefined);
    const diary = clock.read();

    expect(garden).toBe(day);
    expect(diary).toBe(day);
  });

  it('does not let a tab opened after midnight disagree with one opened before it', () => {
    // The Tasks tab is mounted at start-up on Monday evening. The gardener locks
    // the phone, midnight passes, and the Garden tab is opened for the first
    // time on Tuesday morning. Both read one clock, so both read Tuesday.
    const platform = fakePlatform(new Date(2026, 7, 10, 23, 59, 0));
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);
    const beforeMidnight = clock.read();

    platform.fireDue();
    clock.subscribe(() => undefined);
    const afterMidnight = clock.read();

    expect(deviceDateOf(beforeMidnight)).toBe('2026-08-10');
    expect(deviceDateOf(afterMidnight)).toBe('2026-08-11');
    expect(clock.read()).toBe(afterMidnight);
  });

  it('replaces the instant rather than mutating it, so a memo can key on it', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    clock.subscribe(() => undefined);
    const before = clock.read();

    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    expect(clock.read()).not.toBe(before);
    expect(before.getTime()).toBe(evening().getTime());
  });
});

describe('the last listener leaving', () => {
  it('stops watching the foreground and cancels the call it was waiting on', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    const stop = clock.subscribe(() => undefined);
    expect(platform.watching()).toBe(1);

    stop();

    expect(platform.watching()).toBe(0);
    expect(platform.pending()).toBeNull();
  });

  it('leaves nothing that can still tell it something', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    let told = 0;
    const stop = clock.subscribe(() => {
      told += 1;
    });

    stop();
    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    expect(told).toBe(0);
    expect(deviceDateOf(clock.read())).toBe('2026-08-10');
  });

  it('does not happen while another screen is still mounted', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    let told = 0;
    const day = clock.subscribe(() => {
      told += 1;
    });
    clock.subscribe(() => undefined);

    day();
    platform.pass(OVERNIGHT_MS);
    platform.foreground();

    expect(platform.watching()).toBe(1);
    expect(told).toBe(0);
    expect(deviceDateOf(clock.read())).toBe('2026-08-11');
  });

  it('does not arm a second watcher when a screen is added and removed and added', () => {
    const platform = fakePlatform(evening());
    const clock = createClock(platform.source);
    const first = clock.subscribe(() => undefined);
    first();
    clock.subscribe(() => undefined);
    clock.subscribe(() => undefined);

    expect(platform.watching()).toBe(1);
    expect(platform.armed().filter((call) => !call.cancelled)).toHaveLength(1);
  });
});
