import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { color, tokens } from '@trellis/design-tokens';
import type { TaskCandidate } from '@trellis/domain';
import { DeviceEventEmitter, StyleSheet, type ViewStyle } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BACK, DAY_MOVED_ON_HEADING, DAY_MOVED_ON_SENTENCE } from '../day/copy';
import type { Season } from '../day/season';
import {
  METRIC,
  candidateOf,
  localMorningOf,
  seasonOf,
  taskOf,
  type CandidateSpec,
} from '../day/season.test-helper';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { NO_WEEK_HEADING } from '../garden/copy';
import { SCREEN_HAD_NOTHING_TO_DRAW } from '../missing-answer';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { FAILURE_CARD_ID } from '../ui/statements';
import { SeasonContextForTests, type SeasonHandle } from '../use-season';

import { MissingAnswerScreen } from './missing-answer-screen';
import { TaskDetailScreen } from './task-detail-screen';

/**
 * The task detail view on the morning after the job it was opened on.
 *
 * The defect this exists for was live until 23 August 2026 and is finding 2 of
 * the walkthrough of 22 August. A gardener opens a job from the day, puts the
 * phone down, and picks it up again the next morning. The app's one clock reads
 * again on exactly two events, the app returning to the foreground and the
 * phone's calendar turning over, and either one rebuilds the day underneath this
 * screen with no answer filed and so with nothing to close it. The screen then
 * drew an empty canvas: no bar, no words, no way off it, and the tab bar hidden
 * because a screen is pushed.
 *
 * **So the day is moved the way a phone moves it, and never by handing a screen
 * a different prop.** The clock is the real one here, which is the whole point:
 * the wiring between `use-clock.ts` and this screen is the thing that was wrong,
 * and a test that set the day itself would have passed against the defect.
 * `use-clock.test.tsx` is where those two events are proved to reach a mounted
 * screen at all; this is what one of them costs the gardener.
 *
 * Everything stood in for is outside the app: the phone's storage, the light
 * sensor, what the phone reserves for itself, the network and the database. The
 * screen, the day it is built from, the clock, the frame, the card and every
 * sentence on it are the real ones.
 */

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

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
 * The day pulls the reachability watch in and it reads the manifest at import.
 * A test bundle has none, so this is the manifest an installed build would
 * carry, through the real `env-contract` schema.
 */
vi.mock('expo-constants', () => ({
  default: {
    expoConfig: {
      extra: {
        [PUBLIC_ENV_EXTRA_KEY]: {
          EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_moved_on',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'moved-on.apps.googleusercontent.com',
        },
      },
    },
  },
}));

/** The database, which this screen never reaches. */
vi.mock('../supabase', () => ({ supabase: null }));

/** A phone that can reach the internet, so no band claims otherwise. */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/**
 * The event React Native's own `AppState` listens on.
 *
 * Emitting it is how a test is the operating system, which is the same route
 * `use-clock.test.tsx` takes and the same reason: real `AppState`, real
 * subscription, real removal.
 */
const APP_STATE_EVENT = 'appStateDidChange';

/** The one status that means the app is back in front of somebody. */
const ACTIVE = 'active';

/** The day the gardener opens the job on. */
const MONDAY = '2026-08-10';

/** The day the app has moved on to. */
const TUESDAY = '2026-08-11';

/** The day after that, so Tuesday's own job has a window to sit in. */
const FRIDAY = '2026-08-14';

/** The job the screen is opened on, which Monday releases and Tuesday no longer carries. */
const MONDAY_JOB = 'job-monday';

/** The job Tuesday hands the gardener instead, so the day really has moved on. */
const TUESDAY_JOB = 'job-tuesday';

/** Late enough on Monday that the wait for the phone's own midnight is short. */
const MONDAY_EVENING = new Date(2026, 7, 10, 22, 30, 0);

/** The gardener's phone, back in their hand the next morning. */
const TUESDAY_MORNING = localMorningOf(TUESDAY);

/**
 * Long enough to carry `MONDAY_EVENING` past midnight, in milliseconds.
 *
 * Two hours: the evening is 22:30, so this clears the boundary and the second
 * past it the clock aims for, without reaching the following midnight.
 */
const PAST_MIDNIGHT_MS = 2 * 60 * 60 * 1000;

/** Monday's job, as the test states it, so its own rendered words can be read back. */
const MONDAY_SPEC: CandidateSpec = { id: MONDAY_JOB, from: MONDAY, to: TUESDAY };

/**
 * The headline the job draws, taken from the same template the fixture builds
 * it out of rather than typed here.
 *
 * It is what pins the before state: the moved-on card draws no headline and the
 * canvas draws nothing at all, so a case that only looked for the absence of the
 * moved-on heading could not tell the job being on screen from the screen having
 * drawn nothing.
 */
const THE_JOB_HEADLINE = taskOf(MONDAY_SPEC).headline;

/**
 * A season holding one job on Monday and a different one on Tuesday.
 *
 * Monday's window closes at Tuesday's own boundary, so it stops asking rather
 * than carrying forward, which is what makes the stage a different job the
 * moment the calendar turns over. The two jobs are about two different
 * plantings, so they really are two pieces of work and the day really has moved
 * on from the first.
 */
const SEASON: Season = seasonOf([
  { date: MONDAY, released: [candidateOf(MONDAY_SPEC)] },
  { date: TUESDAY, released: [candidateOf({ id: TUESDAY_JOB, from: TUESDAY, to: FRIDAY })] },
]);

/** The one plant both mornings of the re-issued season are about. */
const THE_SAME_PLANT = 'planting-the-same-tomato';

/**
 * The same job, handed over again the next morning under a new identifier.
 *
 * This is the season the identifier comparison got wrong. The engine keys a
 * candidate on the day it generated it, so a job the season keeps asking for
 * arrives on Tuesday as a different identifier and the same piece of work: the
 * same plant, the same template, the same space. The day behind the screen hands
 * the gardener that card, so a screen telling them the day no longer carries
 * their job is contradicting the day it is pushed over.
 */
const RE_ISSUED_SEASON: Season = seasonOf([
  {
    date: MONDAY,
    released: [candidateOf({ ...MONDAY_SPEC, planting: THE_SAME_PLANT })],
  },
  {
    date: TUESDAY,
    released: [
      candidateOf({ id: TUESDAY_JOB, from: TUESDAY, to: FRIDAY, planting: THE_SAME_PLANT }),
    ],
  },
]);

/** The opened job, with a window that keeps it asking all week rather than one night. */
const OPEN_ALL_WEEK: CandidateSpec = { id: MONDAY_JOB, from: MONDAY, to: FRIDAY };

/** The weather job Tuesday releases, which outranks every other kind and so takes the stage. */
const FROSTY_NIGHT: CandidateSpec = {
  id: 'job-weather',
  from: TUESDAY,
  to: FRIDAY,
  weather: true,
};

/** What that weather job draws, so a test can prove which of the two is on screen. */
const WEATHER_HEADLINE = taskOf(FROSTY_NIGHT).headline;

/**
 * The opened job still asking on Tuesday, with a weather job ahead of it.
 *
 * This is the season asking the stage got wrong. The stage is only the first
 * unanswered job, and a weather job outranks an open window, so Tuesday's stack
 * is the weather job and then the job the gardener opened. The day is carrying
 * their job as the very next card while the stage is somebody else's work.
 */
const BEHIND_A_WEATHER_JOB: Season = seasonOf([
  { date: MONDAY, released: [candidateOf(OPEN_ALL_WEEK)] },
  { date: TUESDAY, released: [candidateOf(FROSTY_NIGHT)] },
]);

/**
 * As many weather jobs as the day draws cards, so the opened job is held back.
 *
 * `renderRule.dayMaxCards` is the cap the stack is cut at, so a job past it is
 * carried by the day, counted as held back, and not in the stack the stage came
 * out of at all. Read off the token rather than typed, so moving the cap moves
 * the fixture with it.
 */
const A_FULL_DAY_OF_WEATHER: readonly TaskCandidate[] = Array.from(
  { length: tokens.renderRule.dayMaxCards },
  (_unused, index) =>
    candidateOf({
      ...FROSTY_NIGHT,
      id: `job-weather-${String(index)}`,
      planting: `planting-${String(index)}`,
    }),
);

/** The opened job still asking on Tuesday, with a full day of work in front of it. */
const HELD_BACK_BY_THE_CAP: Season = seasonOf([
  { date: MONDAY, released: [candidateOf(OPEN_ALL_WEEK)] },
  { date: TUESDAY, released: A_FULL_DAY_OF_WEATHER },
]);

/** A season handle over that season, with every write refused. */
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
    // Neither of these is refused. Nothing here takes anything out of a garden
    // or rebuilds a plan, so the strip has nothing to write down either way, and
    // a refusal would fail on the shape of the handle rather than on anything
    // this file is about.
    remove: () => undefined,
    sayPlanMoved: () => undefined,
    saveFailed: false,
  };
}

/** Every line the app wrote for a maintainer while one case ran. */
let logged: string[] = [];

/** True once the screen has asked to be closed. */
let closed = false;

beforeEach(() => {
  logged = [];
  closed = false;
  vi.useFakeTimers();
  vi.setSystemTime(MONDAY_EVENING);
  vi.spyOn(console, 'warn').mockImplementation((...parts: unknown[]) => {
    logged.push(parts.map(String).join(' '));
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/**
 * The detail view, opened on Monday's job.
 *
 * @param season - The season behind it. The two-plantings one unless stated.
 * @returns Nothing. The tree is read off `screen`.
 */
async function openMondaysJob(season: Season = SEASON): Promise<void> {
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider value={handleFor(season)}>
        <RecordProvider>
          <TaskDetailScreen
            onClose={() => {
              closed = true;
            }}
            onMovePlant={() => undefined}
            taskId={MONDAY_JOB}
            units={METRIC}
          />
        </RecordProvider>
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
}

/** Tells the app it has come back to the foreground, the way the device does. */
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

/** What the log carries when a screen was opened with nothing to draw. */
const MOVED_ON_LINE = `trellis: ${SCREEN_HAD_NOTHING_TO_DRAW}: the day the app is holding has moved on from the job the screen was opened on`;

/**
 * The colour of the rule down the side of whichever ruled card is on screen.
 *
 * @returns The colour, as the light palette states it.
 */
function ruleColour(): unknown {
  // The rendered node's props come off an index signature, so the style is
  // reached by key and narrowed here rather than being trusted as a shape.
  const style: unknown = screen.getByTestId(FAILURE_CARD_ID).props['style'];
  const flattened: unknown = StyleSheet.flatten(style as ViewStyle);
  return (flattened as { readonly borderLeftColor?: unknown }).borderLeftColor;
}

describe('the day moving on from the job on the screen', () => {
  it('draws the job while the day is still on it', async () => {
    await openMondaysJob();

    expect(screen.getByText(THE_JOB_HEADLINE)).toBeTruthy();
    expect(screen.queryByText(DAY_MOVED_ON_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it.each([
    ['the app comes back to the foreground', comeBackToTheForeground],
    ['the phone own calendar turns over', passMidnight],
  ])('stays on a job the next morning hands over again when %s', async (_name, moveTheDay) => {
    // The regression the identifier comparison caused. The day behind this
    // screen is showing the very card the screen would be saying it no longer
    // carries, so the two would be contradicting each other about one job.
    await openMondaysJob(RE_ISSUED_SEASON);
    vi.setSystemTime(TUESDAY_MORNING);

    await moveTheDay();

    expect(screen.getByText(THE_JOB_HEADLINE)).toBeTruthy();
    expect(screen.queryByText(DAY_MOVED_ON_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it.each([
    ['the app comes back to the foreground', comeBackToTheForeground],
    ['the phone own calendar turns over', passMidnight],
  ])('stays on a job the day carries behind a weather card when %s', async (_name, moveTheDay) => {
    // The stage is only the first unanswered job, and a weather job outranks an
    // open window, so the day is handing the gardener their job as the next card
    // while somebody else's work is at the front of it.
    await openMondaysJob(BEHIND_A_WEATHER_JOB);
    vi.setSystemTime(TUESDAY_MORNING);

    await moveTheDay();

    expect(screen.getByText(THE_JOB_HEADLINE)).toBeTruthy();
    expect(screen.queryByText(WEATHER_HEADLINE)).toBeNull();
    expect(screen.queryByText(DAY_MOVED_ON_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it.each([
    ['the app comes back to the foreground', comeBackToTheForeground],
    ['the phone own calendar turns over', passMidnight],
  ])('stays on a job the day is holding back for the cap when %s', async (_name, moveTheDay) => {
    // A full day of higher-ranked work puts the opened job past the cap, so it
    // is carried by the day, counted as held back, and not in the stack at all.
    await openMondaysJob(HELD_BACK_BY_THE_CAP);
    vi.setSystemTime(TUESDAY_MORNING);

    await moveTheDay();

    expect(screen.getByText(THE_JOB_HEADLINE)).toBeTruthy();
    expect(screen.queryByText(DAY_MOVED_ON_HEADING)).toBeNull();
    expect(logged).toStrictEqual([]);
  });

  it.each([
    ['the app comes back to the foreground', comeBackToTheForeground],
    ['the phone own calendar turns over', passMidnight],
  ])('says so and keeps a way off the screen when %s', async (_name, moveTheDay) => {
    await openMondaysJob();
    vi.setSystemTime(TUESDAY_MORNING);

    await moveTheDay();

    expect(screen.getByText(DAY_MOVED_ON_HEADING)).toBeTruthy();
    expect(screen.getByText(DAY_MOVED_ON_SENTENCE)).toBeTruthy();
    expect(screen.getByRole('button', { name: BACK })).toBeTruthy();
    expect(screen.queryByText(THE_JOB_HEADLINE)).toBeNull();
  });

  it('goes back to the day when that way off is pressed', async () => {
    await openMondaysJob();
    vi.setSystemTime(TUESDAY_MORNING);
    await comeBackToTheForeground();

    // `fireEvent` rather than `userEvent`, because the clock is faked here and
    // `userEvent` waits on real delays this test never lets run. What is being
    // proved is that the control on the bar reaches the way back, which is the
    // press either of them files.
    await fireEvent.press(screen.getByRole('button', { name: BACK }));

    expect(closed).toBe(true);
  });

  it('says why where a maintainer reads, and never on the surface', async () => {
    await openMondaysJob();
    vi.setSystemTime(TUESDAY_MORNING);

    await comeBackToTheForeground();

    expect(logged).toContain(MOVED_ON_LINE);
    expect(screen.queryByText(MOVED_ON_LINE)).toBeNull();
  });
});

describe('the rule down the side of the card', () => {
  it('is the unconfirmed status slate, because nothing went wrong', async () => {
    await openMondaysJob();
    vi.setSystemTime(TUESDAY_MORNING);

    await comeBackToTheForeground();

    expect(ruleColour()).toBe(color('status.rest.base', 'light'));
  });

  it('is still the rust of a failure on an absence the garden meets', async () => {
    // The other end of the one hue axis, on the same component: a screen over
    // the garden that has nothing to draw is the app admitting it cannot show
    // the gardener something, and that is a failure and stays ruled as one.
    await render(
      <ThemeProvider>
        <MissingAnswerScreen
          backLabel={BACK}
          missing="week"
          onBack={() => undefined}
          title="Add a space"
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(NO_WEEK_HEADING)).toBeTruthy();
    expect(ruleColour()).toBe(color('status.late.base', 'light'));
  });
});
