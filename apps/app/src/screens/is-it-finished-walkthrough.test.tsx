import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { FINISHED_ANSWERS, NOT_TODAY, donePrimaryLabel } from '../day/copy';
import { SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import type { Removal } from '../removal/ask';
import {
  dayAt,
  gardenNobodyHasPicked,
  gardenStandingAtHarvest,
} from '../season/season.test-helper';
import { usePickingAnswers } from '../season/use-picking';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The morning the product asks whether a crop is finished, and what the two
 * answers do.
 *
 * The bug this closes is a garden that could not end: two radish sowings from
 * April 2027 were still `active` in April 2028, still being handed watering,
 * ready-check and heat cards every morning of both seasons.
 * `packages/task-engine/src/finished.test.ts` walks that garden and proves the
 * judgement, and `season/picking.test.ts` proves what the answers do to the
 * plan. Only a mounted screen can show that the question is drawn as a question
 * rather than as work, that its two answers are on it, and that pressing the one
 * that ends the crop reaches the confirmation the captain settled every
 * destructive act goes through.
 *
 * A drawn test rather than a pure one for the reason
 * `the-last-of-it-walkthrough.test.tsx` is one, and it is built on the same
 * fixtures and the same stand-ins: everything replaced is outside the app, which
 * is the phone's clock, its storage, the light sensor, the network and what the
 * phone reserves for itself.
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
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_is_it_finished',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'is-it-finished.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/** The database, which this walk never reaches. */
vi.mock('../supabase', () => ({ supabase: null }));

/** A phone that can reach the internet, so the day draws no no-signal strip. */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/** A bed of basil the gardener has been out for three times and found nothing. */
const NOTHING_TO_PICK = gardenNobodyHasPicked('basil');

/** The same bed on a morning nobody has come back from empty-handed. */
const STILL_PICKING = gardenStandingAtHarvest('basil');

/** The primary on an ordinary card inside its window. */
const DONE = donePrimaryLabel(false);

/** What the confirmation was opened about, which the route records. */
const takenOut: { asked: Removal | null } = { asked: null };

/** The gate the tab shell stands behind, which is `app.tsx`'s own. */
function BehindTheGate(): React.JSX.Element | null {
  const store = useSeasonStore();
  usePickingAnswers();
  if (store.season === null) return null;
  return (
    <TasksScreen
      onMovePlant={() => undefined}
      onOpenGarden={() => undefined}
      onComingBack={() => undefined}
      onOfferRest={() => undefined}
      onOpenTask={() => undefined}
      onTakeOut={(removal) => {
        takenOut.asked = removal;
      }}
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

/** What the garden says the run of empty-handed trips stands at. */
function runIn(wire: WireSeededSeason): number {
  return wire.spaces.flatMap((space) => space.plantings)[0]?.empty_handed_pickings ?? -1;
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
 * walk that has answered four cards has done everything the morning offered.
 */
const MOST_CARDS_A_DAY_HOLDS = 4;

/**
 * Works through the morning until the question is the card on the stage.
 *
 * Which job is on top is the day's decision rather than this file's, so the walk
 * puts each card it is handed off until it meets the question or runs out.
 *
 * **It defers rather than answering, and that is the point rather than a
 * convenience.** Answering the picking card Done is the gardener saying they
 * picked something, which puts the run of empty-handed trips back to nought and
 * correctly takes the question away. A deferral says nothing about the plant at
 * all, which is what a walk needs from the cards it is only passing through.
 *
 * @returns True where the question was reached.
 */
async function walkToTheQuestion(): Promise<boolean> {
  for (let card = 0; card < MOST_CARDS_A_DAY_HOLDS; card += 1) {
    if (screen.queryByText(FINISHED_ANSWERS.moreToCome) !== null) return true;
    if (screen.queryByText(NOT_TODAY) === null) return false;
    await press(NOT_TODAY);
  }
  return screen.queryByText(FINISHED_ANSWERS.moreToCome) !== null;
}

/** Opens the day over one garden, which is what each case below starts with. */
function opensOn(wire: WireSeededSeason): void {
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(wire) : null),
  );
}

beforeEach(() => {
  clock.at = THE_MORNING;
  takenOut.asked = null;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.setItem.mockResolvedValue(undefined);
  opensOn(NOTHING_TO_PICK);
});

describe('the morning the product asks whether a crop is finished', () => {
  it('opens on the gardens the cases were built to offer', () => {
    // A guard on the fixtures rather than a claim about the product: a walk over
    // a garden that asks nothing would pass while proving nothing.
    expect(
      NOTHING_TO_PICK.days
        .flatMap((day) => day.released)
        .some((one) => one.family === 'end_of_life'),
    ).toBe(true);
    expect(
      STILL_PICKING.days.flatMap((day) => day.released).some((one) => one.family === 'end_of_life'),
    ).toBe(false);
    expect(statusIn(NOTHING_TO_PICK)).toBe('active');
  });

  it('never asks a gardener who has been picking', async () => {
    opensOn(STILL_PICKING);

    await openTheDay();
    await settled();

    expect(await walkToTheQuestion()).toBe(false);
  });

  it('draws both answers and the deferral, and no Done', async () => {
    await openTheDay();
    await settled();

    expect(await walkToTheQuestion()).toBe(true);
    expect(screen.queryByText(FINISHED_ANSWERS.finished)).not.toBeNull();
    expect(screen.queryByText(NOT_TODAY)).not.toBeNull();
    // The two answers replace the one every other card carries, because the
    // question is not work and there is nothing here to have done.
    expect(screen.queryByText(DONE)).toBeNull();
  });

  it('ends the crop and opens the confirmation when they say it is finished', async () => {
    await openTheDay();
    await settled();
    expect(await walkToTheQuestion()).toBe(true);

    await press(FINISHED_ANSWERS.finished);

    // The plant is over, and taking it out is a second question the gardener has
    // not answered yet: the confirmation is what asks it.
    await waitFor(() => {
      expect(statusIn(lastSeasonWritten() ?? NOTHING_TO_PICK)).toBe('harvested');
    });
    expect(takenOut.asked?.kind).toBe('planting');
  });

  it('leaves the crop picking, and asks nothing, when they say there is more to come', async () => {
    await openTheDay();
    await settled();
    expect(await walkToTheQuestion()).toBe(true);

    await press(FINISHED_ANSWERS.moreToCome);

    await waitFor(() => {
      expect(runIn(lastSeasonWritten() ?? NOTHING_TO_PICK)).toBe(0);
    });
    const after = lastSeasonWritten() ?? NOTHING_TO_PICK;
    expect(statusIn(after)).toBe('active');
    // Nothing is taken out on this answer, which is the whole of the difference
    // between the two: asking is free and ending is not.
    expect(takenOut.asked).toBeNull();
  });
});
