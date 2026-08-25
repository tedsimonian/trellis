import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { LAST_OF_IT, donePrimaryLabel } from '../day/copy';
import { ANSWER_LOG_KEY, SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import { dayAt, gardenStandingAtHarvest } from '../season/season.test-helper';
import { useWorkedPlantings } from '../season/use-worked';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The gardener who finishes a crop, and the plant that stops asking.
 *
 * `data/enums/planting_status.yaml` has declared three terminal values since the
 * catalogue was written and nothing wrote any of them. Walkthrough 5 found a
 * radish that reached its harvest stage on 17 May and was still being asked for
 * on 12 August: seventeen harvest cards and thirty-two heat-protection cards for
 * a plant that was gone.
 *
 * A drawn test rather than a pure one, and for the reason
 * `planting-out-walkthrough.test.tsx` is one: the claim is about a gardener
 * reaching the card, pressing a control on it, and getting the garden their
 * press left behind. `packages/task-engine/src/end.test.ts` proves what an
 * answer does to a plant and `season/worked.test.ts` proves what the answer log
 * does to the garden. Only a mounted screen over the real store can show that
 * the control is drawn on the right cards at all, and that pressing it reaches
 * the season.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, the network and what the phone reserves for itself.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The morning the walk happens on, which is the fixture's own first day. */
const THE_DAY = dayAt(0);

/** Eight in the morning of it, which is what the phone's clock hands back. */
const THE_MORNING = new Date(`${THE_DAY}T08:00:00.000Z`);

/** What the clock hands back. */
const clock = { at: THE_MORNING };

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

/** The palette, fixed rather than read off a light sensor and device storage. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

vi.mock('../use-clock', () => ({ useClock: () => clock.at }));

/** Device storage, replaced per test so one opening cannot see another's writes. */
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

/** The Expo manifest, which is what a build publishes its environment into. */
vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        [PUBLIC_ENV_EXTRA_KEY]: {
          EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_the_last_of_it',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'the-last-of-it.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/** The database, which this walk never reaches. See `task-detail-primary.test.tsx`. */
vi.mock('../supabase', () => ({ supabase: null }));

/** A phone that can reach the internet, so the day draws no no-signal strip. */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/** A garden holding one basil standing at the stage it is cut from. */
const BASIL = gardenStandingAtHarvest('basil');

/** The same garden holding one radish, which is the crop one pull finishes. */
const RADISH = gardenStandingAtHarvest('radish');

/** The primary on a card inside its window, taken from the module that writes it. */
const DONE = donePrimaryLabel(false);

/** The gate the tab shell stands behind, which is `app.tsx`'s own. */
function BehindTheGate(): React.JSX.Element | null {
  const store = useSeasonStore();
  useWorkedPlantings();
  if (store.season === null) return null;
  return (
    <TasksScreen
      onComingBack={() => undefined}
      onOfferRest={() => undefined}
      onMovePlant={() => undefined}
      onOpenGarden={() => undefined}
      onOpenTask={() => undefined}
      onTakeOut={() => undefined}
      showing
      units={UNITS}
    />
  );
}

/** Opens the day, the way the gardener opens it. */
async function openTheDay(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <BehindTheGate />
        </SeasonProvider>
      </RecordProvider>
    </ThemeProvider>,
  );
}

/** The season in the most recent write to the season key, or null where there is none. */
function lastSeasonWritten(): WireSeededSeason | null {
  const call = storage.setItem.mock.calls.filter(([key]) => key === SEASON_KEY).at(-1);
  return call === undefined ? null : (JSON.parse(call[1]) as WireSeededSeason);
}

/** What the garden says about its one plant. */
function statusIn(wire: WireSeededSeason): string {
  return wire.spaces.flatMap((space) => space.plantings)[0]?.status ?? 'gone';
}

/** Waits until the day has drawn itself, which the date at the top says. */
async function settled(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByText(longDate(THE_DAY))).toBeTruthy();
  });
}

/** Presses a control by the words on it, and lets what it started settle. */
async function press(label: string): Promise<void> {
  await act(async () => {
    await fireEvent.press(screen.getByText(label));
  });
}

/**
 * How many cards a day can hold, which bounds the walk below.
 *
 * `renderRule.dayMaxCards` is four and `day/day.ts` holds the day to it, so a
 * walk that has pressed Done four times has done everything the morning offered.
 */
const MOST_CARDS_A_DAY_HOLDS = 4;

/**
 * Does the whole morning, which is more than the one card a case is about.
 *
 * The day shows one job at a time in its own order, and which job is on top is
 * the day's decision rather than this file's: the radish garden opens on a
 * heat-protection card and reaches the harvest second.
 */
async function doTheWholeMorning(): Promise<void> {
  for (let card = 0; card < MOST_CARDS_A_DAY_HOLDS; card += 1) {
    if (screen.queryByText(DONE) === null) return;
    await press(DONE);
  }
}

/** Opens the day over one garden, which is what each case below starts with. */
function opensOn(wire: WireSeededSeason): void {
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(wire) : null),
  );
}

beforeEach(() => {
  clock.at = THE_MORNING;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.setItem.mockResolvedValue(undefined);
  opensOn(BASIL);
});

describe('the morning a gardener finishes a crop', () => {
  it('opens on the work the fixtures were built to offer', () => {
    // Not a claim about the product so much as a guard on the fixtures: a walk
    // over a garden with no harvest job in it would pass while proving nothing.
    for (const wire of [BASIL, RADISH]) {
      expect(wire.days.flatMap((day) => day.released).some((one) => one.family === 'harvest')).toBe(
        true,
      );
      expect(statusIn(wire)).toBe('active');
    }
  });

  it('offers the answer on a crop that is cut again and again', async () => {
    await openTheDay();
    await settled();

    // Basil is `cut_and_come_again`: the plant regrows for several more cuts, so
    // only the gardener can say when there will be no more.
    expect(screen.queryByText(LAST_OF_IT)).not.toBeNull();
  });

  it('ends the plant when the gardener presses it', async () => {
    await openTheDay();
    await settled();
    await press(LAST_OF_IT);

    await waitFor(() => {
      expect(statusIn(lastSeasonWritten() ?? BASIL)).toBe('harvested');
    });
  });

  it('leaves the plant picking when they press Done instead', async () => {
    await openTheDay();
    await settled();
    await press(DONE);

    // The answer reached the log, so the press landed and the silence below is
    // the product's decision rather than a control nobody pressed. The work
    // happened and the plant did not end, which is the whole difference between
    // the two controls.
    await waitFor(() => {
      expect(storage.setItem.mock.calls.some(([key]) => key === ANSWER_LOG_KEY)).toBe(true);
    });
    expect(statusIn(lastSeasonWritten() ?? BASIL)).toBe('active');
  });

  it('never offers it where the record already says one pull takes the plant', async () => {
    opensOn(RADISH);

    await openTheDay();
    await settled();

    // Radish is `lift_whole`. Pressing Done is what ends it, and a control
    // offering to end it again would be a question the data has answered. Asked
    // of every card the morning holds, because the harvest is the second of them
    // and a check of the first alone would prove nothing.
    for (let card = 0; card < MOST_CARDS_A_DAY_HOLDS; card += 1) {
      if (screen.queryByText(DONE) === null) break;
      expect(screen.queryByText(LAST_OF_IT)).toBeNull();
      await press(DONE);
    }
  });

  it('ends a radish on Done alone, with nobody asked', async () => {
    opensOn(RADISH);

    await openTheDay();
    await settled();
    await doTheWholeMorning();

    await waitFor(() => {
      expect(statusIn(lastSeasonWritten() ?? RADISH)).toBe('harvested');
    });
  });
});
