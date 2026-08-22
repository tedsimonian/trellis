import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deviceDateOf, longDate } from '../day/calendar';
import { JUST_NOW, WHEN_DID_YOU_DO_IT, donePrimaryLabel } from '../day/copy';
import { localMorningOf } from '../day/season.test-helper';
import { ANSWER_LOG_KEY, SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import type { WireSeededSeason } from '../generated/seeded-season';
import type { AnswerLog } from '../record/answers';
import { RecordProvider } from '../record/provider';
import { dayAt, gardenStandingAtHarvest } from '../season/season.test-helper';
import { useWorkedPlantings } from '../season/use-worked';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The gardener who comes back after the plan has run out.
 *
 * Measured against the real engine on 22 August 2026: a job whose window closed
 * on 15 October 2027 still looked open on the morning of 20 April 2028, because
 * the Tasks screen falls back to the last day it knows about and every window
 * state on it was read at that day. So nobody was asked which day the work
 * happened, and pressing Done wrote a diary entry dated 20 April 2028 for an act
 * that did not happen.
 *
 * Which day the screen should show on a return morning is a product decision and
 * is not settled here; the fallback below is drawn exactly as it was. What is
 * settled is narrower and is the whole of this file: **an answer is never filed
 * on a day the gardener was not asked about.**
 *
 * A drawn test rather than a pure one, and for the reason
 * `the-last-of-it-walkthrough.test.tsx` is one. `day/state.test.ts` proves that
 * the screen carries the two instants apart and that the question is asked at
 * the right one; only a mounted screen over the real store can show that
 * pressing the real control on the real card reaches the question rather than
 * the record.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, the network and what the phone reserves for itself.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The one day the plan holds, which is therefore the last day it knows about. */
const THE_PLANS_LAST_DAY = dayAt(0);

/**
 * How long the gardener was away, in days.
 *
 * Well past `renderRule.completionBackstopDays`, so the list of days the
 * question opens is bounded by the design system's backstop rather than by the
 * job's own window, which is the shape the return morning was measured in: ten
 * months, against a fourteen-day backstop.
 */
const DAYS_AWAY = 120;

/**
 * The morning they came back on.
 *
 * Built from local parts and stepped on in local days, because the app reads the
 * wall clock as the gardener's own time of day and the drawn suite cannot
 * restate `TZ`. An ISO `Z` instant here would be a different calendar date west
 * of UTC-9, so the fixture has to be zone-independent by construction.
 */
const THE_RETURN_DAY = localMorningOf(THE_PLANS_LAST_DAY);
THE_RETURN_DAY.setDate(THE_RETURN_DAY.getDate() + DAYS_AWAY);

/** That morning as the phone's own calendar states it. */
const THE_RETURN_DATE = deviceDateOf(THE_RETURN_DAY);

/** What the clock hands back. */
const clock = { at: THE_RETURN_DAY };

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
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_came_back',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'came-back.apps.googleusercontent.com',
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
 * The plan the gardener walked away from: one day of work and nothing after it.
 *
 * A garden standing at its harvest, cut to its own first day, so the last day
 * the plan knows about is a day that holds work. A plan whose last day was empty
 * would draw a quiet day and there would be no card to press.
 */
function thePlanTheyLeft(): WireSeededSeason {
  const garden = gardenStandingAtHarvest('basil');
  return { ...garden, days: garden.days.slice(0, 1) };
}

/** The plan, built once because nothing in this file changes it. */
const THE_PLAN = thePlanTheyLeft();

/** The primary on a job whose window has closed, taken from the module that writes it. */
const MARK_DONE = donePrimaryLabel(true);

/** The primary on a job inside its window, which is what a return morning must not draw. */
const DONE = donePrimaryLabel(false);

/** The gate the tab shell stands behind, which is `app.tsx`'s own. */
function BehindTheGate(): React.JSX.Element | null {
  const store = useSeasonStore();
  useWorkedPlantings();
  if (store.season === null) return null;
  return (
    <TasksScreen
      onOpenGarden={() => undefined}
      onOpenTask={() => undefined}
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

/** Waits until the day has drawn itself, which the date at the top says. */
async function settled(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByText(longDate(THE_PLANS_LAST_DAY))).toBeTruthy();
  });
}

/** Presses a control by the words on it, and lets what it started settle. */
async function press(label: string): Promise<void> {
  await act(async () => {
    await fireEvent.press(screen.getByText(label));
  });
}

/** Everything written to the answer log, or an empty log where nothing was. */
function answersWritten(): AnswerLog {
  const call = storage.setItem.mock.calls.filter(([key]) => key === ANSWER_LOG_KEY).at(-1);
  return call === undefined ? [] : (JSON.parse(call[1]) as AnswerLog);
}

beforeEach(() => {
  clock.at = THE_RETURN_DAY;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.setItem.mockResolvedValue(undefined);
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(THE_PLAN) : null),
  );
});

describe('the morning a gardener comes back to a plan that has run out', () => {
  it('opens on work the plan they left actually held', () => {
    // A guard on the fixture rather than a claim about the product: a plan whose
    // last day held nothing would draw a quiet day and every press below would
    // prove nothing.
    expect(THE_PLAN.days).toHaveLength(1);
    expect(THE_PLAN.days[0]?.released.length ?? 0).toBeGreaterThan(0);
  });

  it('still shows the last day it knows about, which is the fallback as drawn', async () => {
    await openTheDay();
    await settled();

    // Unchanged, and deliberately so. Which day a return morning should show is
    // a product decision and is not settled here.
    expect(screen.queryByText(longDate(THE_PLANS_LAST_DAY))).not.toBeNull();
  });

  it('says the window has closed, rather than drawing the job as if it were open', async () => {
    await openTheDay();
    await settled();

    expect(screen.queryByText(MARK_DONE)).not.toBeNull();
    expect(screen.queryByText(DONE)).toBeNull();
  });

  it('asks which day the work happened instead of filing it', async () => {
    await openTheDay();
    await settled();
    await press(MARK_DONE);

    // The question is up and nothing has reached the record. Before this was
    // fixed the press wrote an answer straight away, stamped with the day the
    // gardener came back on and no question asked.
    expect(screen.queryByText(WHEN_DID_YOU_DO_IT)).not.toBeNull();
    expect(screen.queryByText(JUST_NOW)).not.toBeNull();
    expect(answersWritten()).toStrictEqual([]);
  });

  it('files on the day the gardener named, once they name one', async () => {
    await openTheDay();
    await settled();
    await press(MARK_DONE);
    await press(JUST_NOW);

    await waitFor(() => {
      expect(answersWritten()).toHaveLength(1);
    });
    // `Just now` is today, said in the gardener's own words on the control they
    // pressed, so the day it files on is a day they were shown.
    const [filed] = answersWritten();
    expect(filed?.answer).toBe('done');
    expect(filed?.answer === 'done' ? filed.effectiveOn : null).toBe(THE_RETURN_DATE);
  });
});
