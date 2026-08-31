import { render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { awayLine, donePrimaryLabel } from '../day/copy';
import { deviceDateOf, longDate } from '../day/calendar';
import { localMorningOf } from '../day/season.test-helper';
import { AWAY_KEY, SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import type { WireSeededSeason } from '../generated/seeded-season';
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
 * the Tasks screen fell back to the last day it knew about and every window
 * state on it was read at that day. So nobody was asked which day the work
 * happened, and pressing Done wrote a diary entry dated 20 April 2028 for an act
 * that did not happen.
 *
 * `scenario-coming-back.html` settles both halves of that morning and this file
 * walks them. The header is today and there is no fallback to anything else, so
 * the job whose window closed months ago is not on the screen at all: the card
 * calls that "a second defect closed for nothing", because the seam and the
 * residual behind it were one fault. And the sentence the system has published
 * since setting up was drawn, which no screen could source until now, is said
 * on the band under the weather.
 *
 * A drawn test rather than a pure one, and for the reason
 * `the-last-of-it-walkthrough.test.tsx` is one. `day/state.test.ts` proves the
 * screen settles on today and `day/away.test.ts` proves which of the three
 * shapes the sentence takes; only a mounted screen over the real store can show
 * that the real day, read off the real clock through the real season, draws the
 * real band.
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

/**
 * The sentence the day says about the absence, written by the module that owns it.
 *
 * Built from the same three facts the app builds it from rather than typed, so
 * a change to the wording is a change in one place. 120 days is well inside the
 * seeded cell's own growing season, and nothing in this garden came to nothing,
 * so it is the published shape: the reassurance.
 */
const THE_BED = THE_PLAN.spaces[0];
if (THE_BED === undefined) throw new Error('The plan they left holds no space to name.');

const WELCOME_BACK = awayLine({
  kind: 'nothing_ended',
  place: { kind: 'space', name: THE_BED.name },
  days: DAYS_AWAY,
});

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

/** Waits until the day has drawn itself, which the date at the top says. */
async function settled(): Promise<void> {
  await waitFor(() => {
    expect(screen.getByText(longDate(THE_RETURN_DATE))).toBeTruthy();
  });
}

/** What the app last wrote down about the gardener's visits, or null. */
function visitWritten(): unknown {
  const call = storage.setItem.mock.calls.filter(([key]) => key === AWAY_KEY).at(-1);
  return call === undefined ? null : JSON.parse(call[1]);
}

beforeEach(() => {
  clock.at = THE_RETURN_DAY;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.setItem.mockResolvedValue(undefined);
  storage.getItem.mockImplementation((key: string) => {
    if (key === SEASON_KEY) return Promise.resolve(JSON.stringify(THE_PLAN));
    // The device remembers the last morning they opened it, which is the day
    // the plan they walked away from was built for.
    if (key === AWAY_KEY) {
      return Promise.resolve(JSON.stringify({ openedOn: THE_PLANS_LAST_DAY, reported: null }));
    }
    return Promise.resolve(null);
  });
});

describe('the morning a gardener comes back to a plan that has run out', () => {
  it('opens on work the plan they left actually held', () => {
    // A guard on the fixture rather than a claim about the product: a plan whose
    // last day held nothing would prove nothing about a job going quiet below.
    expect(THE_PLAN.days).toHaveLength(1);
    expect(THE_PLAN.days[0]?.released.length ?? 0).toBeGreaterThan(0);
  });

  it('shows today, and never the last day the plan reached', async () => {
    await openTheDay();
    await settled();

    // The captain's first ruling of 24 August 2026, on the screen. The header
    // read 14 October 2027 on the morning of 20 April 2028 before this.
    expect(screen.queryByText(longDate(THE_RETURN_DATE))).not.toBeNull();
    expect(screen.queryByText(longDate(THE_PLANS_LAST_DAY))).toBeNull();
  });

  it('carries no job from the plan they left, because none of it reaches today', async () => {
    await openTheDay();
    await settled();

    // The second defect, closed for nothing: a job is drawn while its window
    // still touches the day, and none of that plan's windows touches today. So
    // there is no control to press and nothing that can file a diary entry for
    // an act that did not happen.
    expect(screen.queryByText(donePrimaryLabel(false))).toBeNull();
    expect(screen.queryByText(donePrimaryLabel(true))).toBeNull();
  });

  it('says how long the garden has been on its own', async () => {
    await openTheDay();

    // The sentence this system has published since setting up was drawn, on the
    // first surface after the session opens, which is the only one that can
    // source it: it has the garden and it has the clock.
    await waitFor(() => {
      expect(screen.getByText(WELCOME_BACK)).toBeTruthy();
    });
  });

  it('writes the morning down, so the sentence is said once and not again', async () => {
    await openTheDay();
    await settled();

    await waitFor(() => {
      expect(visitWritten()).toStrictEqual({
        openedOn: THE_RETURN_DATE,
        reported: { from: THE_PLANS_LAST_DAY, on: THE_RETURN_DATE },
      });
    });
  });
});
