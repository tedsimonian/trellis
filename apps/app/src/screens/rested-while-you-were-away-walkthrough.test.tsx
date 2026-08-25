import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deviceDateOf, longDate } from '../day/calendar';
import { awayLine } from '../day/copy';
import { localMorningOf } from '../day/season.test-helper';
import { withRestedWhileAway } from '../day/season';
import { AWAY_KEY, SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { restedWhileYouWereAwayLine } from '../garden/copy';
import type { ComingBack } from '../garden/coming-back';
import { useRestWhileAway } from '../garden/use-rest-while-away';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import { dayAt, gardenStandingAtHarvest } from '../season/season.test-helper';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The gardener who has been away a whole growing season, and the morning after.
 *
 * The captain's decision of 25 August 2026, walked end to end: the product puts
 * the garden down rather than picking a year-old plan back up, and then asks
 * what the gardener came back to before it plans anything.
 *
 * A drawn test rather than a pure one, and for the reason
 * `came-back-next-season-walkthrough.test.tsx` is one.
 * `garden/rested-while-you-were-away.test.ts` proves every decision in it: which
 * absence rests a garden, which beds it reaches, which sentence the band draws
 * and what each answer writes. Only a mounted screen over the real store can
 * show that the real clock, through the real absence, really rests the real
 * garden, and that the band it then draws is a control rather than a statement.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, the network and what the phone reserves for itself.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The last day the plan they walked away from reaches. */
const THE_PLANS_LAST_DAY = dayAt(0);

/**
 * How long the gardener was away, in days.
 *
 * Past the seeded cell's own `growing_season_days`, which is 176, so the day
 * answers `season_turned` rather than counting days. The figure is deliberately
 * well past it rather than one day over: this file is about what happens after a
 * whole season, and `day/away.test.ts` is where the boundary itself is pinned.
 */
const DAYS_AWAY = 400;

/** The morning they came back on, built from local parts so it is zone-independent. */
const THE_RETURN_DAY = localMorningOf(THE_PLANS_LAST_DAY);
THE_RETURN_DAY.setDate(THE_RETURN_DAY.getDate() + DAYS_AWAY);

/** That morning as the phone's own calendar states it. */
const THE_RETURN_DATE = deviceDateOf(THE_RETURN_DAY);

/** The morning after it, which is when the question is the only thing left to say. */
const THE_MORNING_AFTER_DAY = new Date(THE_RETURN_DAY);
THE_MORNING_AFTER_DAY.setDate(THE_MORNING_AFTER_DAY.getDate() + 1);

/** That morning as the phone's own calendar states it. */
const THE_MORNING_AFTER = deviceDateOf(THE_MORNING_AFTER_DAY);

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
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_rested_away',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'rested-away.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/** The database, which this walk never reaches. See `task-detail-primary.test.tsx`. */
vi.mock('../supabase', () => ({ supabase: null }));

/** A phone that can reach the internet, so the day draws no no-signal strip. */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/** The plan the gardener walked away from: one day of work and nothing after it. */
function thePlanTheyLeft(): WireSeededSeason {
  const garden = gardenStandingAtHarvest('basil');
  return { ...garden, days: garden.days.slice(0, 1) };
}

/** The plan, built once because nothing in this file changes it. */
const THE_PLAN = thePlanTheyLeft();

/** The one bed in it, which every sentence here names. */
const THE_BED = THE_PLAN.spaces[0];
if (THE_BED === undefined) throw new Error('The plan they left holds no space to name.');

/** The same plan as the product leaves it on the morning back. */
const THE_PLAN_PUT_DOWN = withRestedWhileAway(THE_PLAN, [THE_BED.id], THE_RETURN_DATE);

/** The welcome, written by the module that owns it rather than typed here. */
const WELCOME_BACK = awayLine({
  kind: 'season_turned',
  place: { kind: 'space', name: THE_BED.name },
  since: THE_PLANS_LAST_DAY,
});

/** The question the band asks the morning after, written by the same module the app writes it from. */
const SHALL_I_PICK_IT_UP = restedWhileYouWereAwayLine(THE_BED.name);

/** What the coming-back band handed the navigator, or null where it was never pressed. */
const opened = { question: null as ComingBack | null };

/** The gate the tab shell stands behind, which is `app.tsx`'s own. */
function BehindTheGate(): React.JSX.Element | null {
  const store = useSeasonStore();
  // Mounted here because `app.tsx` mounts it beside the season rather than on
  // this screen: a garden nobody plans for any more must not depend on which
  // tab the gardener happened to open first.
  useRestWhileAway();
  if (store.season === null) return null;
  return (
    <TasksScreen
      onComingBack={(question) => {
        opened.question = question;
      }}
      onMovePlant={() => undefined}
      onOfferRest={() => undefined}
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
async function settled(on: string): Promise<void> {
  await waitFor(() => {
    expect(screen.getByText(longDate(on))).toBeTruthy();
  });
}

/** The season as the app last wrote it down, or null where it never did. */
function seasonWritten(): WireSeededSeason | null {
  const call = storage.setItem.mock.calls.filter(([key]) => key === SEASON_KEY).at(-1);
  return call === undefined ? null : (JSON.parse(call[1]) as WireSeededSeason);
}

/**
 * The phone as it stands on one morning.
 *
 * @param season - The season the device holds.
 * @param openedOn - The last morning the app was opened.
 * @param reportedOn - The morning the absence was reported, or null.
 */
function phoneHolding(season: WireSeededSeason, openedOn: string, reportedOn: string | null): void {
  storage.getItem.mockImplementation((key: string) => {
    if (key === SEASON_KEY) return Promise.resolve(JSON.stringify(season));
    if (key === AWAY_KEY) {
      const reported = reportedOn === null ? null : { from: THE_PLANS_LAST_DAY, on: reportedOn };
      return Promise.resolve(JSON.stringify({ openedOn, reported }));
    }
    return Promise.resolve(null);
  });
}

beforeEach(() => {
  clock.at = THE_RETURN_DAY;
  opened.question = null;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.setItem.mockResolvedValue(undefined);
  // The device remembers the last morning they opened it, which is the day the
  // plan they walked away from was built for.
  phoneHolding(THE_PLAN, THE_PLANS_LAST_DAY, null);
});

describe('the morning the product puts a garden down', () => {
  it('opens on a garden nobody had rested', () => {
    // A guard on the fixture rather than a claim about the product.
    expect(THE_BED.resting_since).toBeUndefined();
  });

  it('rests the bed the gardener was still tending, and says the product did', async () => {
    await openTheDay();
    await settled(THE_RETURN_DATE);

    await waitFor(() => {
      const bed = seasonWritten()?.spaces[0];
      expect(bed?.resting_since).toBe(THE_RETURN_DATE);
      expect(bed?.rested_while_away_on).toBe(THE_RETURN_DATE);
    });
  });

  it('says the welcome first, because that is what this one morning is for', async () => {
    await openTheDay();

    // The question about the bed stands until it is answered, so it can afford
    // to wait a morning. The welcome cannot: it is gone by tomorrow.
    await waitFor(() => {
      expect(screen.getByText(WELCOME_BACK)).toBeTruthy();
    });
    expect(screen.queryByText(SHALL_I_PICK_IT_UP)).toBeNull();
  });
});

describe('the morning after', () => {
  beforeEach(() => {
    clock.at = THE_MORNING_AFTER_DAY;
    // The absence was reported yesterday, so the welcome is spent and the
    // garden is the one the product put down.
    phoneHolding(THE_PLAN_PUT_DOWN, THE_RETURN_DATE, THE_RETURN_DATE);
  });

  it('asks whether to pick the bed back up', async () => {
    await openTheDay();
    await settled(THE_MORNING_AFTER);

    await waitFor(() => {
      expect(screen.getByText(SHALL_I_PICK_IT_UP)).toBeTruthy();
    });
  });

  it('opens the question when the band is pressed, naming the bed it named', async () => {
    await openTheDay();
    await settled(THE_MORNING_AFTER);
    const band = await screen.findByText(SHALL_I_PICK_IT_UP);

    await fireEvent.press(band);

    // A band that promises a screen is drawn as a control only where the screen
    // exists, which is the rule every mark in this app keeps. The bed travels on
    // the notice rather than being looked up again, so the gardener arrives
    // where the sentence they pressed said they would.
    expect(opened.question).toStrictEqual({
      spaceId: THE_BED.id,
      spaceName: THE_BED.name,
      since: THE_RETURN_DATE,
    });
  });

  it('leaves the bed resting and the question owed while nothing is answered', async () => {
    await openTheDay();
    await settled(THE_MORNING_AFTER);

    // Nothing about a plant moved and nothing about the bed moved, so the same
    // question is asked again rather than the product deciding a second time.
    await waitFor(() => {
      expect(screen.getByText(SHALL_I_PICK_IT_UP)).toBeTruthy();
    });
    const bed = seasonWritten()?.spaces[0] ?? THE_PLAN_PUT_DOWN.spaces[0];
    expect(bed?.rested_while_away_on).toBe(THE_RETURN_DATE);
    expect(bed?.plantings).toStrictEqual(THE_BED.plantings);
  });
});
