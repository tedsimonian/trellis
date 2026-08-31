import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { donePrimaryLabel } from '../day/copy';
import { ANSWER_LOG_KEY, SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import { dayAt, raisedGarden } from '../season/season.test-helper';
import { useWorkedPlantings } from '../season/use-worked';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The gardener who puts their plants in the ground, and the plant that moves.
 *
 * Nine of the thirty-five curated records gate `vegetative` on a completed
 * planting-out job, and nothing in the product read one: the walkthrough of 20
 * August 2026 released that job every morning of its window, had it answered
 * every morning, filed it in the diary every morning, and found the plant still
 * at `seedling` on day 120.
 *
 * A drawn test rather than a pure one, and for the reason
 * `what-the-plant-looks-like-walkthrough.test.tsx` is one: the claim is about a
 * gardener reaching the card, pressing it, and getting the season their press
 * left behind. `packages/task-engine`'s own `stage-after-a-job.test.ts` proves
 * what a completed job does to a plant and `season/worked.test.ts` proves what
 * the answer log does to the garden. Only a mounted screen over the real store
 * can show that the answer reaches the season at all, which is what
 * `app.tsx` mounting `WorkedPlantings` beside the tab shell is for.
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
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_planting_out',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'planting-out.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/** The database, which this walk never reaches. See `task-detail-primary.test.tsx`. */
vi.mock('../supabase', () => ({ supabase: null }));

/** A phone that can reach the internet, so the day draws no no-signal strip. */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/**
 * The garden the walk opens on: two plants raised under cover with their whole
 * hardening-off run behind them, so the work on the day is putting them in.
 */
const READY = raisedGarden(14);

/** Every plant the fixture holds, which is what the walk has to move. */
const RAISED = READY.spaces.flatMap((space) => space.plantings);

/** The primary on a card inside its window, taken from the module that writes it. */
const DONE = donePrimaryLabel(false);

/**
 * The gate the tab shell stands behind, which is `app.tsx`'s own.
 *
 * `useWorkedPlantings` is wired in here for the reason `app.tsx` mounts
 * `WorkedPlantings` beside the tab shell rather than inside a screen: the answer
 * is given on the day and again from the task detail view behind it, and the
 * plant it moves is read by every other tab.
 */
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

/** Where one plant stands in a season. */
function stageOf(wire: WireSeededSeason, plantingId: string): string {
  return (
    wire.spaces.flatMap((space) => space.plantings).find((held) => held.id === plantingId)
      ?.current_stage_key ?? 'gone'
  );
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
 * Does the whole morning, which for this garden starts with putting the plants
 * in the ground.
 *
 * Every card rather than one per plant, because the day shows one job at a time
 * in its own order and a plant that has just gone in opens work of its own. Which
 * job is on top is the day's decision rather than this file's.
 */
async function doTheWholeMorning(): Promise<void> {
  for (let card = 0; card < MOST_CARDS_A_DAY_HOLDS; card += 1) {
    if (screen.queryByText(DONE) === null) return;
    await press(DONE);
  }
}

beforeEach(() => {
  clock.at = THE_MORNING;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(READY) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
});

describe('the morning the plants go in the ground', () => {
  it('opens on the work the fixture was built to offer', () => {
    // Not a claim about the product so much as a guard on the fixture: a walk
    // over a garden with no planting-out job in it would pass while proving
    // nothing at all.
    expect(RAISED.length).toBeGreaterThan(0);
    expect(RAISED.every((planting) => planting.current_stage_key === 'seedling')).toBe(true);
    expect(
      READY.days
        .flatMap((day) => day.released)
        .some((candidate) => candidate.family === 'transplant'),
    ).toBe(true);
  });

  it('moves the plants on when the gardener says they are in', async () => {
    // The whole finding, end to end. Before: both plants stand at `seedling` and
    // the same job is offered again tomorrow. After: they stand at `vegetative`,
    // which is what their own records say a completed planting-out job enters.
    await openTheDay();
    await settled();
    await doTheWholeMorning();

    await waitFor(() => {
      for (const planting of RAISED) {
        expect(stageOf(lastSeasonWritten() ?? READY, planting.id)).toBe('vegetative');
      }
    });
    const after = lastSeasonWritten();
    if (after === null) throw new Error('Nothing was written to the device.');
    // The day the work happened, which is what every `elapsed_days` gate after
    // this stage counts from.
    for (const planting of after.spaces.flatMap((space) => space.plantings)) {
      expect(planting.stage_entered_on).toBe(THE_DAY);
    }
  });

  it('takes the job off the plan rather than offering it again tomorrow', async () => {
    // The visible half. A candidate is keyed on the day it was generated, so a
    // job that settled nothing came back with a new identity every morning for
    // as long as its window stood.
    await openTheDay();
    await settled();
    await doTheWholeMorning();

    await waitFor(() => {
      expect(stageOf(lastSeasonWritten() ?? READY, RAISED[0]?.id ?? '')).toBe('vegetative');
    });
    const after = lastSeasonWritten();
    if (after === null) throw new Error('Nothing was written to the device.');
    const stillOffered = after.days
      .flatMap((day) => day.released)
      .filter((candidate) => candidate.family === 'transplant');

    expect(stillOffered).toStrictEqual([]);
  });

  it('writes the answer to the log as well as to the garden', async () => {
    // Two stores agreeing about one tick, which is the shape no pure module can
    // hold. The log is history and the garden is what the garden now says about
    // itself; both have to reach the device.
    await openTheDay();
    await settled();
    await press(DONE);

    await waitFor(() => {
      expect(storage.setItem.mock.calls.some(([key]) => key === ANSWER_LOG_KEY)).toBe(true);
    });
  });
});
