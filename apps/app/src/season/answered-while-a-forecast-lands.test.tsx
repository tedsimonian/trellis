import type { Forecast } from '@trellis/domain';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { localMorningOf } from '../day/season.test-helper';
import { SEASON_KEY } from '../device-keys';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider, useRecord } from '../record/provider';
import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { reforecastSeason } from './replan';
import { dayAt, seededCrops } from './season.test-helper';
import { useForecastRefresh } from './use-forecast-refresh';

/**
 * A gardener answering a frost card while a fresher forecast is still in the air.
 *
 * The two guards that keep an answered card on the day it was released on are
 * proved in `replan.test.ts`, which hands the rebuild a set of settled jobs. The
 * half only this can prove is that the set the rebuild is really handed is the
 * one the answer log holds at the instant the fold runs.
 *
 * That is where the two triggers make it a race rather than a curiosity. The
 * forecast is fetched when the day turns over and when the app comes back to the
 * gardener's hand, the read is three attempts at a five second ceiling, and the
 * second of those triggers is exactly the moment a gardener opens the app and
 * answers the card they opened it for. The hook calls back with the function it
 * captured when the fetch began, so a fold reading the set its own render was
 * drawn with would rebuild the plan as though that card were still open.
 *
 * The cost is silent and cannot be undone: the diary is written from the cards
 * on the days behind today, so dropping one takes the entry for work the
 * gardener really did off the book for good.
 */

/** How the probe is driven, and what the assertions read back. */
const ISSUED = 'issued';
const WARNING = 'warning';
const ANSWER = 'answer';

/** What the probe says while device storage has not answered yet. */
const READING = 'reading';

/** The day the stale warning is released on, which is the season's first. */
const FIRST_DAY = dayAt(0);

/** The day the app is opened on, which is the morning after that. */
const TODAY = dayAt(1);

/** The night the frost falls on, which both forecasts below agree about. */
const FROSTY_NIGHT = dayAt(2);

/** How likely the frost looks when it is first seen, which is the elevated band. */
const ELEVATED_PROBABILITY = 0.45;

/** How likely it looks by the next morning, which is the high band. */
const HIGH_PROBABILITY = 0.75;

/** How cold that night is, in the Celsius every forecast row states one in. */
const FROSTY_LOW_C = -1;

/** What the fresh forecast says about itself, which is how the rebuild is told from a stall. */
const FETCHED_AT = `${TODAY}T06:00:00.000Z`;

/**
 * The committed forecast with one frosty night in it, at a stated band.
 *
 * @param wire - The season whose forecast is being chilled.
 * @param band - The band that night carries.
 * @param probability - How likely the frost is.
 * @returns The forecast.
 */
function frosty(wire: WireSeededSeason, band: 'elevated' | 'high', probability: number): Forecast {
  return {
    ...wire.forecast,
    days: wire.forecast.days.map((day) =>
      day.date === FROSTY_NIGHT
        ? {
            ...day,
            frost_probability: probability,
            frost_band: band,
            temperature_min_c: FROSTY_LOW_C,
          }
        : day,
    ),
  };
}

/** The plan the gardener is already holding, which warned about the night at the elevated band. */
const WARNED: WireSeededSeason = reforecastSeason({
  wire: SEEDED_SEASON,
  spaces: SEEDED_SEASON.spaces,
  crops: seededCrops(),
  forecast: frosty(SEEDED_SEASON, 'elevated', ELEVATED_PROBABILITY),
  today: FIRST_DAY,
  answered: new Set(),
});

/** The forecast the refresh brings back, which sharpens the same night to the high band. */
const SHARPER: Forecast = {
  ...frosty(WARNED, 'high', HIGH_PROBABILITY),
  issued_at: FETCHED_AT,
};

/** One day of a plan, in whichever shape the caller is holding it. */
interface DayOfAPlan {
  readonly date: string;
  readonly released: readonly { readonly id: string; readonly family: string }[];
}

/**
 * The frost cards one day of a plan released.
 *
 * @param days - The plan, in date order.
 * @param date - The day being read.
 * @returns Their identifiers, in the order the day released them.
 */
function frostCardsOn(days: readonly DayOfAPlan[], date: string): readonly string[] {
  return (days.find((day) => day.date === date)?.released ?? [])
    .filter((candidate) => candidate.family === 'frost.protect')
    .map((candidate) => candidate.id);
}

/** The warning the gardener is holding, which is the card the answer below settles. */
const [STALE_CARD = ''] = frostCardsOn(WARNED.days, FIRST_DAY);

/** The request, held open until a test lets it land. The real one is `onboarding/season-for.ts`. */
const forecastFor = vi.fn<() => Promise<Forecast>>();

/** Hands the fresh forecast to whichever fetch is still in the air. */
let land: ((forecast: Forecast) => void) | null = null;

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
 * draw its focus ring. Replacing the hook keeps this file about the answer log
 * rather than about device storage and the light sensor.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({ choice: 'system', scheme: 'light', ready: true, setChoice: () => undefined }),
}));

/** A screen that states what the plan holds, and gives the frost card its answer. */
function Probe(): React.JSX.Element {
  const store = useSeasonStore();
  const record = useRecord();
  useForecastRefresh();
  const season = store.season;
  return (
    <>
      <Text testID={ISSUED}>{season === null ? READING : season.forecast.issued_at}</Text>
      <Text testID={WARNING}>
        {season === null ? READING : frostCardsOn(season.days, FIRST_DAY).join(' ')}
      </Text>
      <Pressable
        testID={ANSWER}
        onPress={() => {
          record.append({
            answer: 'done',
            taskId: STALE_CARD,
            effectiveOn: TODAY,
            answeredOn: TODAY,
            source: 'just-now',
          });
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

/** Opens the app on the warned plan and waits for the refresh to be in the air. */
async function openWithAFetchInTheAir(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <Probe />
        </SeasonProvider>
      </RecordProvider>
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(forecastFor).toHaveBeenCalledTimes(1);
  });
}

/** Lets the fresh forecast land, and waits for the plan rebuilt on it. */
async function letTheForecastLand(): Promise<void> {
  await act(async () => {
    land?.(SHARPER);
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(lineOn(ISSUED)).toBe(FETCHED_AT);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(localMorningOf(TODAY));
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockImplementation((key) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(WARNED) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
  land = null;
  forecastFor.mockReset();
  forecastFor.mockImplementation(
    () =>
      new Promise<Forecast>((resolve) => {
        land = resolve;
      }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a fresher forecast landing on a plan', () => {
  it('retires the warning it has overtaken where nobody answered it', async () => {
    // The other half of the claim below, and the reason it is worth making: on
    // this plan and this pair of forecasts the supersession really does fire, so
    // the card surviving in the next test is the answer doing the work rather
    // than a rebuild that changed nothing.
    await openWithAFetchInTheAir();

    await letTheForecastLand();

    expect(lineOn(WARNING)).toBe('');
    expect(STALE_CARD).not.toBe('');
  });

  it('keeps a warning answered while it was still in the air', async () => {
    await openWithAFetchInTheAir();

    await fireEvent.press(screen.getByTestId(ANSWER));
    await letTheForecastLand();

    // The set the rebuild reads has to be the one the log holds now, not the one
    // the render that started the fetch was drawn with.
    expect(lineOn(WARNING)).toBe(STALE_CARD);
  });
});
