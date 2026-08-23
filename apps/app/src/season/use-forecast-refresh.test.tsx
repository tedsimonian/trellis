import { FORECAST_HORIZON_DAYS, type Forecast } from '@trellis/domain';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { DeviceEventEmitter, Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SEASON_KEY } from '../device-keys';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { reforecastSeason } from './replan';
import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { useForecastRefresh } from './use-forecast-refresh';

/**
 * The forecast being fetched again, as a phone actually meets it: the real
 * store, the real clock, the real `AppState`.
 *
 * `refresh.test.ts` proves the rule against stated ages and this proves the
 * wiring, so neither repeats the other. The defect this exists for is the one
 * the scout measured on 14 August 2026: the forecast was fetched once, at the
 * end of setting up, and never again, so after seven days the weather line
 * emptied and the plan went on being drawn for two more months against weather
 * nobody had checked.
 *
 * Four claims, and they are the whole of the captain's decision. It fetches when
 * the day turns over. It fetches when the app comes back to the gardener's hand.
 * It does not fetch because something else made the app draw again. And a fetch
 * that fails leaves the gardener with the forecast and the plan they already
 * had, because that is their own data and the quiet strip is what says it is out
 * of date.
 */

/** How the probe is driven, and what the assertions read back. */
const ISSUED = 'issued';
const DAYS = 'days';
const COUNT_UP = 'count-up';

/** The event React Native's own `AppState` listens on, which is how a test is the phone. */
const APP_STATE_EVENT = 'appStateDidChange';

/** The one status that means the app is back in front of somebody. */
const ACTIVE = 'active';

/** An evening on the second day of the committed season, late enough for a short wait to midnight. */
const EVENING = new Date(2026, 7, 10, 22, 30, 0);

/** The day after `EVENING`, as the device reads it once the calendar has turned. */
const TOMORROW = '2026-08-11';

/** The next morning, for a phone picked up after the calendar has turned. */
const NEXT_MORNING = new Date(2026, 7, 11, 8, 0, 0);

/** Half an hour, in milliseconds. Inside the refresh interval, so a fetch is not owed. */
const HALF_AN_HOUR_MS = 30 * 60 * 1000;

/** A day, in milliseconds, which is the step `A_WEEK_IN_A_DRAWER` counts back in. */
const A_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A stored forecast old enough to be worth fetching, as an instant of this
 * file's own.
 *
 * Three tests below used to name `A_WEEK_IN_A_DRAWER` here, which
 * was old only while the committed recording sat behind `EVENING`. Retaking
 * that recording on 18 August 2026 moved it past this file's clock and the
 * three turned red. Counted back from `EVENING` by the horizon the forecast
 * itself reaches, `FORECAST_HORIZON_DAYS`, so it stays the case this file is
 * about: a phone that has been in a drawer for a week.
 */
const A_WEEK_IN_A_DRAWER = new Date(
  EVENING.getTime() - FORECAST_HORIZON_DAYS * A_DAY_MS,
).toISOString();

/** Long enough to carry `EVENING` past midnight without reaching the following one. */
const PAST_MIDNIGHT_MS = 2 * 60 * 60 * 1000;

/** What the fresh forecast says about itself, which is how a swap is told from a stall. */
const FETCHED_AT = '2026-08-11T06:00:00.000Z';

/**
 * A day's rain, in millimetres: more than the thirstiest crop this garden grows
 * asks for in a whole week.
 *
 * Read off the committed records rather than chosen, so it stays true as the
 * catalogue moves. At this figure `waterOutdoorHold` finds every watering job
 * covered by rain, which is what makes the rebuilt plan provably a different
 * plan from the one the stored forecast produced.
 */
const A_SOAKING_DAY_MM = Math.max(
  ...Object.values(SEEDED_SEASON.crops).map((crop) => crop.water.water_mm_per_week.min),
);

/** The forecast the service hands back: the committed one, under new weather. */
const FETCHED: Forecast = {
  ...SEEDED_SEASON.forecast,
  issued_at: FETCHED_AT,
  days: SEEDED_SEASON.forecast.days.map((day) => ({
    ...day,
    precipitation_mm: A_SOAKING_DAY_MM,
    precipitation_probability: 1,
  })),
};

/** The request, replaced per test. The real one is `onboarding/season-for.ts`. */
const forecastFor = vi.fn<() => Promise<Forecast>>();

vi.mock('../onboarding/season-for', () => ({
  forecastFor: () => forecastFor(),
}));

/** Device storage, replaced per test so one test cannot see another's writes. */
const storage = {
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => storage.setItem(key, value),
  },
}));

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's control is the app's own `Pressable`, which reads the palette to
 * draw its focus ring. Replacing the hook keeps this file about the forecast
 * rather than about device storage and the light sensor.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({ choice: 'system', scheme: 'light', ready: true, setChoice: () => undefined }),
}));

/**
 * A season on the device, carrying a forecast of a stated age.
 *
 * @param issuedAt - When that forecast was retrieved.
 * @returns The season, in the shape the device stores.
 */
function storedSeason(issuedAt: string): WireSeededSeason {
  return { ...SEEDED_SEASON, forecast: { ...SEEDED_SEASON.forecast, issued_at: issuedAt } };
}

/** The first planting of the first space, which the probe's control counts up. */
const [FIRST_SPACE] = SEEDED_SEASON.spaces;
const FIRST_PLANTING = FIRST_SPACE?.plantings[0]?.id ?? '';

/** A screen that states what the season holds and gives one ordinary thing to do to it. */
function Probe(): React.JSX.Element {
  const store = useSeasonStore();
  useForecastRefresh();
  const season = store.season;
  return (
    <>
      <Text testID={ISSUED}>{season === null ? 'reading' : season.forecast.issued_at}</Text>
      <Text testID={DAYS}>
        {season === null ? 'reading' : String(season.days.flatMap((day) => day.released).length)}
      </Text>
      <Pressable
        testID={COUNT_UP}
        onPress={() => {
          store.setCount(FIRST_SPACE?.id ?? '', FIRST_PLANTING, (count) => count + 1);
        }}
      />
    </>
  );
}

/**
 * What the probe currently states.
 *
 * @param testID - Which of its two lines to read.
 * @returns The text on that line.
 */
function lineOn(testID: string): string {
  return screen
    .getByTestId(testID)
    .children.filter((child): child is string => typeof child === 'string')
    .join('');
}

/**
 * Opens the app on a stored season and waits for the device to have answered.
 *
 * @param issuedAt - When the stored forecast was retrieved.
 */
async function openOn(issuedAt: string): Promise<void> {
  storage.getItem.mockResolvedValue(JSON.stringify(storedSeason(issuedAt)));
  await render(
    <ThemeProvider>
      <SeasonProvider>
        <Probe />
      </SeasonProvider>
    </ThemeProvider>,
  );
  // The device having answered, rather than the forecast still being the stored
  // one: a season old enough to be worth fetching may already have been
  // replaced by the time this returns, which is the point of two of the tests
  // below.
  await waitFor(() => {
    expect(lineOn(DAYS)).not.toBe('reading');
  });
}

/** Tells the app it is back in the gardener's hand, the way the device does. */
async function comeBackToTheForeground(): Promise<void> {
  await act(() => {
    DeviceEventEmitter.emit(APP_STATE_EVENT, { app_state: ACTIVE });
  });
}

/** Lets the phone's own calendar turn over, with nobody touching it. */
async function passMidnight(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(PAST_MIDNIGHT_MS);
  });
}

/**
 * The season most recently written to the device.
 *
 * The key is asserted here rather than in each test, because a write under
 * another key would be a different defect entirely.
 *
 * @returns The season written, in the shape the device stores.
 */
function lastWritten(): WireSeededSeason {
  const call = storage.setItem.mock.calls.at(-1);
  expect(call?.[0]).toBe(SEASON_KEY);
  return JSON.parse(String(call?.[1])) as WireSeededSeason;
}

/** Waits for the fresh forecast to have taken the stored one's place. */
async function waitForTheNewForecast(): Promise<void> {
  await waitFor(() => {
    expect(lineOn(ISSUED)).toBe(FETCHED_AT);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(EVENING);
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.setItem.mockResolvedValue(undefined);
  forecastFor.mockReset();
  forecastFor.mockResolvedValue(FETCHED);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a season whose forecast is still fresh', () => {
  it('is left alone when the app opens on it', async () => {
    await openOn(new Date(EVENING.getTime() - HALF_AN_HOUR_MS).toISOString());

    expect(forecastFor).not.toHaveBeenCalled();
  });

  it('fetches a fresh forecast when the phone turns the day over', async () => {
    await openOn(new Date(EVENING.getTime() - HALF_AN_HOUR_MS).toISOString());

    await passMidnight();

    await waitForTheNewForecast();
    expect(forecastFor).toHaveBeenCalledTimes(1);
  });

  it('rebuilds the plan on it rather than only swapping the weather in', async () => {
    // The serious half of the defect. A refreshed forecast under a plan built on
    // the old one leaves the gardener being told what to do on weather nobody
    // has checked, one layer down. Named by calling the rule that does the
    // rebuilding rather than by restating a count, because a count typed here
    // would go stale the next time the committed season moved.
    const stored = storedSeason(new Date(EVENING.getTime() - HALF_AN_HOUR_MS).toISOString());
    await openOn(stored.forecast.issued_at);

    await passMidnight();

    await waitForTheNewForecast();
    const rebuilt = reforecastSeason({
      wire: stored,
      spaces: stored.spaces,
      crops: new Map(Object.entries(stored.crops)),
      forecast: FETCHED,
      today: TOMORROW,
      answered: new Set(),
    });
    expect(lastWritten().days).toStrictEqual(rebuilt.days);
    // The plan really did change, so the claim above is about a rebuild rather
    // than about two identical arrays.
    expect(rebuilt.days).not.toStrictEqual(stored.days);
  });

  it('fetches a fresh forecast when the app comes back to the foreground', async () => {
    await openOn(new Date(EVENING.getTime() - HALF_AN_HOUR_MS).toISOString());
    vi.setSystemTime(NEXT_MORNING);

    await comeBackToTheForeground();

    await waitForTheNewForecast();
    expect(forecastFor).toHaveBeenCalledTimes(1);
  });

  it('is left alone when the app comes back inside the interval', async () => {
    // The gardener glanced at something else and came straight back. The free
    // service carries a non-commercial allowance, and no model it reads has
    // published a new run in that time.
    await openOn(new Date(EVENING.getTime() - HALF_AN_HOUR_MS).toISOString());

    await comeBackToTheForeground();

    expect(forecastFor).not.toHaveBeenCalled();
  });
});

describe('an ordinary render', () => {
  it('does not fetch, however old the stored forecast is', async () => {
    // A season old enough to be worth fetching, opened and then changed by the
    // gardener rather than by the clock. Counting a plant up is the smallest
    // real thing that redraws every screen holding the season.
    await openOn(A_WEEK_IN_A_DRAWER);
    await waitForTheNewForecast();
    forecastFor.mockClear();

    await fireEvent.press(screen.getByTestId(COUNT_UP));

    expect(forecastFor).not.toHaveBeenCalled();
  });
});

describe('a fetch that fails', () => {
  it('leaves the forecast and the plan the gardener already had', async () => {
    const stored = A_WEEK_IN_A_DRAWER;
    forecastFor.mockRejectedValue(new Error('the network is not there'));
    await openOn(stored);
    const plan = lineOn(DAYS);

    await comeBackToTheForeground();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(forecastFor).toHaveBeenCalled();
    expect(lineOn(ISSUED)).toBe(stored);
    expect(lineOn(DAYS)).toBe(plan);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('does not try again until the next time the day turns or the app returns', async () => {
    forecastFor.mockRejectedValue(new Error('the network is not there'));
    await openOn(A_WEEK_IN_A_DRAWER);
    await waitFor(() => {
      expect(forecastFor).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(screen.getByTestId(COUNT_UP));

    expect(forecastFor).toHaveBeenCalledTimes(1);
  });
});
