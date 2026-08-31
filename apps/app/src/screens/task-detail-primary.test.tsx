import { render, screen } from '@testing-library/react-native';
import type { TaskFamily } from '@trellis/domain';
import { COMPLETION_WORDS_BY_FAMILY } from '@trellis/task-engine';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import type { Season } from '../day/season';
import { METRIC, candidateOf, seasonOf } from '../day/season.test-helper';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

import { TaskDetailScreen } from './task-detail-screen';
import { TasksScreen } from './tasks-screen';

/**
 * What the primary control says on each of the two surfaces that answer a job.
 *
 * The captain settled `task-detail-primary-label` on 2026-08-17: the task detail
 * screen's main control says the job's own words, and the day card's says
 * "Done". Those are two deliberately different labels on one action, which is
 * exactly the shape a later edit collapses by accident, so both are read off a
 * real rendered tree here rather than off the modules that decide them.
 *
 * It is a drawn test rather than a pure one for the reason the container spec
 * card's is: `day/copy.ts` was already right about the words on 2026-08-17 and
 * the screen drew "Done" anyway, because the screen called the other function.
 * Only a mounted component can catch that.
 *
 * Two job families, because the whole claim about the detail view is that the
 * words follow the job. A test on one family would pass against a hardcoded
 * sentence.
 */

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/** The morning both screens are opened on, inside the window of every job below. */
const MORNING = new Date('2026-08-12T09:00:00.000Z');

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

/** One instant for both screens, so neither reads the day the suite happens to run on. */
vi.mock('../use-clock', () => ({ useClock: () => MORNING }));

/** A device that has answered and holds nothing, which is a first run. */
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: () => Promise.resolve(null),
    setItem: () => Promise.resolve(),
  },
}));

/**
 * The Expo manifest, which is what a build publishes its environment into.
 *
 * Both screens pull the reachability watch in, and it reads the manifest at
 * import. A test bundle has none, so this is the manifest an installed build
 * would carry, through the real `env-contract` schema.
 */
vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        [PUBLIC_ENV_EXTRA_KEY]: {
          EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_detail_primary',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'detail.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/**
 * The database, which neither screen reaches here.
 *
 * The outbox behind the day imports the client, and the client pulls in a URL
 * polyfill that expects a bundler rather than Node, so the module cannot load
 * at all. Nothing below presses a control that would call it.
 */
vi.mock('../supabase', () => ({ supabase: null }));

/**
 * A phone that can reach the internet.
 *
 * The real watch answers by asking the Supabase address over the network, which
 * a test must not do: the request outlives the assertion and the answer would
 * depend on the machine the suite runs on. The day draws no notice at all when
 * the answer is `reachable`, which is the state both screens are photographed
 * in and the only one this file is about.
 */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/** The day `MORNING` falls on, as the device reads it. */
const TODAY = '2026-08-12';

/** When the jobs below open, and when they close. Both hold all day. */
const WINDOW_FROM = '2026-08-11';
const WINDOW_TO = '2026-08-20';

/** A job the gardener stakes, which is the routine family in the season helper. */
const STAKING = 'job-support';

/** A job the weather forces, which is the other family and a different verb. */
const COVERING = 'job-frost';

/** How cold the frost job's own night goes, in the Celsius every source states one in. */
const FROST_LOW_C = -2;

/** The two jobs, each on its own season, because the day shows one at a time. */
const JOBS: Readonly<Record<string, { readonly season: Season; readonly family: TaskFamily }>> = {
  [STAKING]: {
    season: seasonOf([
      {
        date: TODAY,
        released: [candidateOf({ id: STAKING, from: WINDOW_FROM, to: WINDOW_TO })],
      },
    ]),
    family: 'support',
  },
  [COVERING]: {
    season: seasonOf([
      {
        date: TODAY,
        released: [
          candidateOf({
            id: COVERING,
            from: WINDOW_FROM,
            frostLowC: FROST_LOW_C,
            to: WINDOW_TO,
            weather: true,
          }),
        ],
      },
    ]),
    family: 'frost.protect',
  },
};

/** A season handle over one hand-built season, with every write refused. */
function handleFor(season: Season): SeasonHandle {
  const refuse = (): never => {
    throw new Error('This test writes no season.');
  };
  return {
    season,
    reading: false,
    plant: refuse,
    setPurpose: refuse,
    setSpaceName: refuse,
    setContainerLabel: refuse,
    rest: refuse,
    restContainer: refuse,
    restWhileAway: refuse,
    sayRestOffered: refuse,
    sayStillTending: refuse,
    setSun: refuse,
    setFitting: refuse,
    setContainerSize: refuse,
    setContainerCount: refuse,
    setContainerFilled: refuse,
    addContainer: refuse,
    movePlanting: refuse,
    setCount: refuse,
    addSpace: refuse,
    addPlanting: refuse,
    sow: refuse,
    stock: refuse,
    setSupplyMark: refuse,
    observe: refuse,
    work: refuse,
    settle: refuse,
    pick: refuse,
    water: refuse,
    shade: refuse,
    grow: refuse,
    refreshForecast: refuse,
    // Not refused: the day this test draws has no rebuilt plan behind it, so
    // the strip has nothing to write down, and a refusal here would fail on the
    // shape of the handle rather than on anything the test is about.
    remove: () => undefined,
    sayPlanMoved: () => undefined,
    saveFailed: false,
  };
}

describe('the primary that answers a job', () => {
  it.each(Object.keys(JOBS))('says the job own words on the detail view: %s', async (jobId) => {
    const job = JOBS[jobId];
    if (job === undefined) throw new Error('The job table lost an entry.');

    await render(
      <ThemeProvider>
        <SeasonContextForTests.Provider value={handleFor(job.season)}>
          <RecordProvider>
            <TaskDetailScreen
              onClose={() => undefined}
              onMovePlant={() => undefined}
              taskId={jobId}
              units={METRIC}
            />
          </RecordProvider>
        </SeasonContextForTests.Provider>
      </ThemeProvider>,
    );

    expect(
      screen.getByText(`I have ${COMPLETION_WORDS_BY_FAMILY[job.family].claimed}`),
    ).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();
  });

  it.each(Object.keys(JOBS))('says Done on the day card: %s', async (jobId) => {
    const job = JOBS[jobId];
    if (job === undefined) throw new Error('The job table lost an entry.');

    await render(
      <ThemeProvider>
        <SeasonContextForTests.Provider value={handleFor(job.season)}>
          <RecordProvider>
            <TasksScreen
              onComingBack={() => undefined}
              onOfferRest={() => undefined}
              onMovePlant={() => undefined}
              onOpenGarden={() => undefined}
              onOpenTask={() => undefined}
              onTakeOut={() => undefined}
              showing
              units={METRIC}
            />
          </RecordProvider>
        </SeasonContextForTests.Provider>
      </ThemeProvider>,
    );

    expect(screen.getByText('Done')).toBeTruthy();
    expect(
      screen.queryByText(`I have ${COMPLETION_WORDS_BY_FAMILY[job.family].claimed}`),
    ).toBeNull();
  });
});
