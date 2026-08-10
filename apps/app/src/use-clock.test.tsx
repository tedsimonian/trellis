import { act, render, screen } from '@testing-library/react-native';
import { AppState, DeviceEventEmitter, Text } from 'react-native';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { deviceDateOf } from './day/calendar';
import { useClock } from './use-clock';

/**
 * The clock as a phone actually meets it: mounted screens, the real `AppState`,
 * and the real timer.
 *
 * `clock.test.ts` proves the rule against a fake platform and this proves the
 * edge, so neither repeats the other. Everything here is the half that file
 * cannot reach: that a mounted screen redraws, that the three tabs are handed
 * one instant because the clock is one module-scope object, and that unmounting
 * the last of them really does take the subscription and the timer away.
 *
 * The defect this exists for shipped on 2026-08-10. The clock was read once per
 * mount, so a phone opened on Monday evening and opened again on Tuesday morning
 * still said Monday. No test over a pure module could have seen it, because the
 * thing that was wrong was the wiring between a hook and the platform.
 */

/**
 * The event React Native's own `AppState` listens on.
 *
 * `AppState` is a listener over the device event emitter, so emitting this is
 * how a test is the operating system: real `AppState`, real subscription, real
 * removal. The name is React Native's rather than this app's, which is why it is
 * named here once. A rename upstream fails this file loudly, which is the point.
 */
const APP_STATE_EVENT = 'appStateDidChange';

/** The one status that means the app is back in front of somebody. */
const ACTIVE = 'active';

/** An evening late enough that the wait for midnight is short. */
const EVENING = new Date(2026, 7, 10, 22, 30, 0);

/** The date `EVENING` falls on, as the device reads it. */
const MONDAY = '2026-08-10';

/** The next day, which is what the app must roll over to. */
const TUESDAY = '2026-08-11';

/** The day after that, for the second turn of the calendar. */
const WEDNESDAY = '2026-08-12';

/** The gardener's phone, back in their hand the next morning. */
const TUESDAY_MORNING = new Date(2026, 7, 11, 8, 0, 0);

/** A whole week in the drawer, which is a phone reopened rather than resumed. */
const NEXT_WEEK = new Date(2026, 7, 17, 9, 0, 0);

/**
 * Long enough to carry `EVENING` past midnight, in milliseconds.
 *
 * Two hours: the evening is 22:30, so this clears the boundary and the second
 * past it the clock aims for, without reaching the following midnight.
 */
const PAST_MIDNIGHT_MS = 2 * 60 * 60 * 1000;

/** A full day, for turning the calendar over a second time. */
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How many listeners `AppState` keeps on that event for its own sake.
 *
 * One, for the handler it installs when it is first built, which is what turns
 * the device's event into the `change` every caller subscribes to. Measured
 * rather than assumed, because it belongs to React Native and not to this app.
 */
let platformWatchers = 0;

beforeAll(() => {
  // Subscribing and unsubscribing is what builds `AppState`, and building it is
  // what installs the handler being counted here.
  AppState.addEventListener('change', () => undefined).remove();
  platformWatchers = DeviceEventEmitter.listenerCount(APP_STATE_EVENT);
});

/**
 * How many screens' worth of foreground watching the app currently has in place.
 *
 * @returns The count with React Native's own handler taken off it, so zero means
 *   the clock is watching nothing.
 */
function foregroundWatchers(): number {
  return DeviceEventEmitter.listenerCount(APP_STATE_EVENT) - platformWatchers;
}

/**
 * Tells the app it has come back to the foreground, the way the device does.
 *
 * @param status - The status the operating system is reporting.
 */
async function reportAppState(status: string): Promise<void> {
  await act(() => {
    DeviceEventEmitter.emit(APP_STATE_EVENT, { app_state: status });
  });
}

/** Lets the phone's own calendar turn over, with nobody touching it. */
async function passMidnight(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(PAST_MIDNIGHT_MS);
  });
}

/** One tab, drawn as nothing but the day it is working from. */
function Tab({ name }: { readonly name: string }): React.JSX.Element {
  return <Text testID={name}>{deviceDateOf(useClock())}</Text>;
}

/**
 * The day one tab is showing.
 *
 * @param name - Which tab to read.
 * @returns The date that tab has drawn.
 */
function dayOn(name: string): string {
  return screen
    .getByTestId(name)
    .children.filter((child): child is string => typeof child === 'string')
    .join('');
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(EVENING);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a screen holding the clock', () => {
  it('draws the day the phone is on', async () => {
    await render(<Tab name="tasks" />);

    expect(dayOn('tasks')).toBe(MONDAY);
  });

  it('redraws on the new day when the app comes back to the foreground', async () => {
    await render(<Tab name="tasks" />);
    vi.setSystemTime(TUESDAY_MORNING);

    await reportAppState(ACTIVE);

    expect(dayOn('tasks')).toBe(TUESDAY);
  });

  it.each(['background', 'inactive'])('does not redraw when the app goes %s', async (status) => {
    await render(<Tab name="tasks" />);
    vi.setSystemTime(TUESDAY_MORNING);

    await reportAppState(status);

    expect(dayOn('tasks')).toBe(MONDAY);
  });

  it('redraws at midnight with nobody touching the phone', async () => {
    await render(<Tab name="tasks" />);

    await passMidnight();

    expect(dayOn('tasks')).toBe(TUESDAY);
  });

  it('goes on doing it, so a second night is no different from the first', async () => {
    await render(<Tab name="tasks" />);

    await passMidnight();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ONE_DAY_MS);
    });

    expect(dayOn('tasks')).toBe(WEDNESDAY);
  });
});

describe('the three tabs', () => {
  it('are handed one instant, whenever each of them was mounted', async () => {
    // Tasks is mounted at start-up. The gardener locks the phone, midnight
    // passes, and the Garden and Diary tabs are opened for the first time the
    // next morning. All three read one clock, so all three read Tuesday.
    const view = await render(<Tab name="tasks" />);
    await passMidnight();

    await view.rerender(
      <>
        <Tab name="tasks" />
        <Tab name="garden" />
        <Tab name="diary" />
      </>,
    );

    expect(dayOn('tasks')).toBe(TUESDAY);
    expect(dayOn('garden')).toBe(TUESDAY);
    expect(dayOn('diary')).toBe(TUESDAY);
  });

  it('move on together rather than one at a time', async () => {
    await render(
      <>
        <Tab name="tasks" />
        <Tab name="garden" />
        <Tab name="diary" />
      </>,
    );
    vi.setSystemTime(TUESDAY_MORNING);

    await reportAppState(ACTIVE);

    expect(dayOn('tasks')).toBe(TUESDAY);
    expect(dayOn('garden')).toBe(TUESDAY);
    expect(dayOn('diary')).toBe(TUESDAY);
  });

  it('arm one timer between them and not one each', async () => {
    await render(
      <>
        <Tab name="tasks" />
        <Tab name="garden" />
        <Tab name="diary" />
      </>,
    );

    expect(vi.getTimerCount()).toBe(1);
  });

  it('leave the timer armed while any one of them is still mounted', async () => {
    const view = await render(
      <>
        <Tab name="tasks" />
        <Tab name="garden" />
      </>,
    );

    await view.rerender(<Tab name="tasks" />);

    expect(vi.getTimerCount()).toBe(1);
    expect(foregroundWatchers()).toBe(1);
  });
});

describe('the last screen unmounting', () => {
  it('cancels the timer rather than leaving it to fire into nothing', async () => {
    const view = await render(<Tab name="tasks" />);
    expect(vi.getTimerCount()).toBe(1);

    await view.unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops listening for the foreground', async () => {
    const view = await render(<Tab name="tasks" />);
    expect(foregroundWatchers()).toBe(1);

    await view.unmount();

    expect(foregroundWatchers()).toBe(0);
  });

  it('does not arm a second timer when the app is opened again', async () => {
    const first = await render(<Tab name="tasks" />);
    await first.unmount();

    await render(<Tab name="tasks" />);

    expect(vi.getTimerCount()).toBe(1);
    expect(foregroundWatchers()).toBe(1);
  });

  it('reads the clock afresh when a screen comes back, however long it was', async () => {
    const first = await render(<Tab name="tasks" />);
    await first.unmount();
    vi.setSystemTime(NEXT_WEEK);

    await render(<Tab name="tasks" />);

    expect(dayOn('tasks')).toBe(deviceDateOf(NEXT_WEEK));
  });
});

describe('coming back to the foreground', () => {
  it('leaves one timer armed and not two', async () => {
    await render(<Tab name="tasks" />);
    vi.setSystemTime(TUESDAY_MORNING);

    await reportAppState(ACTIVE);

    expect(vi.getTimerCount()).toBe(1);
  });

  it('does not roll the day on twice for one night', async () => {
    // The phone was awake through midnight, so the timer has already fired. The
    // gardener picks it up an hour later and the app must still be on Tuesday
    // rather than a day ahead of the calendar.
    await render(<Tab name="tasks" />);
    await passMidnight();

    await reportAppState(ACTIVE);

    expect(dayOn('tasks')).toBe(TUESDAY);
    expect(vi.getTimerCount()).toBe(1);
  });
});
