import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { tokens } from '@trellis/design-tokens';
import { defaultUnitPreferences } from '@trellis/domain';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { ANSWER_LOG_KEY, SEASON_KEY } from '../device-keys';
import { PUBLIC_ENV_EXTRA_KEY } from '../env-contract';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { donePrimaryLabel, NOT_TODAY, NOTHING_WRITTEN_DOWN, OBSERVATION_LABELS } from '../day/copy';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { styleOf, type Drawn } from '../ui/drawn.test-helper';
import { useObservedPlantings } from '../season/use-observed';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { TasksScreen } from './tasks-screen';

/**
 * The gardener who is asked what their plant looks like, answers, and gets the
 * work their answer opens.
 *
 * The whole growth chain hangs on this one act. Every curated crop record stops
 * its second stage on a `user_observation`, so time alone carries a planting to
 * the first stage of its own spine and no further, and sixteen of the engine's
 * nineteen rules are gated on a stage that never moves. A walkthrough of 19
 * August 2026 measured a whole Minneapolis season as watering for exactly that
 * reason.
 *
 * A drawn test rather than a pure one, because the claim is about a gardener
 * reaching this, understanding it and answering it. `packages/task-engine`'s own
 * `observe.test.ts` proves when the question is asked, `season/observed.test.ts`
 * proves what the answer does to the garden, and `garden/edits.test.ts` and
 * `garden/comes-back-after-a-reinstall.test.ts` prove it reaches the account.
 * Only a mounted screen over the real store can show the card on the day, the
 * press, and the plan the press leaves behind.
 *
 * Everything stood in for is outside the app: the phone's clock, its storage,
 * the light sensor, the network and what the phone reserves for itself. The
 * store, the day, the card, the answer log and the rebuild are the real ones.
 */

/** The gardener's units, stated rather than read off the device. */
const UNITS = defaultUnitPreferences('US');

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/**
 * The morning the walk happens on, which is the seeded season's second day.
 *
 * That day asks about the cherry tomato, because the plant is standing on
 * `fruiting` and its record stops `harvest` on a look. So the question this walk
 * answers is one the committed artefact really offers rather than one built to
 * suit the case.
 *
 * It was the first day until 20 August 2026, and the question moved rather than
 * the walk being retimed to suit itself. The seeded garden is set up in mid
 * August with a radish sowing still to make, so it now carries the seed job for
 * that sowing on its opening morning; three jobs a day is the release cap, and
 * this question is the fourth. `season/sown.test.ts` holds why that job exists.
 */
const THE_DAY = '2026-08-19';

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
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_what_the_plant_looks_like',
          EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'looks-like.apps.googleusercontent.com',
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
 * The question the committed season asks on its first day, and the plant it is
 * about.
 *
 * Read off the artefact rather than typed, because the three files behind it
 * move together and an identifier written here would go stale in silence.
 */
const QUESTION = (() => {
  const asked = SEEDED_SEASON.days
    .flatMap((day) => day.released)
    .find((candidate) => candidate.template_id.startsWith('observe.confirm.'));
  if (asked === undefined) throw new Error('The committed season asks about no plant.');
  return asked;
})();

/** The plant the question is about. */
const ASKED_ABOUT = QUESTION.planting_id ?? '';

/** The curated question itself, which is what the card has to be showing. */
const PROMPT = String(QUESTION.slot_values['observation'] ?? '');

/** Where the plant stands before anybody looks at it. */
function stageOf(wire: WireSeededSeason): string {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === ASKED_ABOUT);
  if (planting === undefined) throw new Error('The seeded garden holds no such plant.');
  return planting.current_stage_key;
}

/** How many jobs of one family a plan holds for the plant being asked about. */
function jobsFor(wire: WireSeededSeason, family: string): number {
  return wire.days.reduce(
    (total, day) =>
      total +
      day.released.filter(
        (candidate) => candidate.planting_id === ASKED_ABOUT && candidate.family === family,
      ).length,
    0,
  );
}

/**
 * The gate the tab shell stands behind, which is `app.tsx`'s own.
 *
 * `useObservedPlantings` is wired in here for the reason `app.tsx` mounts
 * `ObservedPlantings` beside the tab shell rather than inside a screen: the
 * answer is given on the day and the plant it moves is read by every other tab,
 * so it has to reach the season wherever it was given. It is the real hook and
 * the real rule behind it.
 */
function BehindTheGate(): React.JSX.Element | null {
  const store = useSeasonStore();
  useObservedPlantings();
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
 * walk that has pressed Done five times has not found the question and never
 * will. It is a guard against a silent infinite loop rather than a claim.
 */
const MOST_CARDS_A_DAY_HOLDS = 4;

/** The primary on a card inside its window, taken from the module that writes it. */
const DONE = donePrimaryLabel(false);

/**
 * Works through the morning until the question about the plant is on the stage.
 *
 * The day shows one job at a time in its own order, and the question sits behind
 * whatever the weather has forced: on this morning a heat run is coming and that
 * outranks everything. So the gardener does the work in front of them first,
 * which is exactly what they would do, and the question is what they reach.
 *
 * @throws {Error} When the day never offers it, which would make every claim in
 *         this file vacuous rather than false.
 */
async function workThroughToTheQuestion(): Promise<void> {
  for (let card = 0; card <= MOST_CARDS_A_DAY_HOLDS; card += 1) {
    if (screen.queryByText(PROMPT) !== null) return;
    await press(DONE);
  }
  throw new Error('The day never asked about the plant.');
}

/**
 * The card the question is drawn on, found by the boundary every card carries.
 *
 * Walked up from the question rather than taken at a fixed depth, because what
 * this is asked for is containment: whether the two answers are inside the card
 * or beside it in the day's foot. `radius.md` is the card's own corner and
 * nothing between the two carries one.
 *
 * @returns The card.
 * @throws {Error} When the question was drawn outside a card altogether.
 */
function theCard(): Drawn {
  let node: Drawn | string | null = screen.getByText(PROMPT);
  while (node !== null && typeof node !== 'string') {
    if (styleOf(node)['borderRadius'] === tokens.radius.md) return node;
    node = node.parent;
  }
  throw new Error('The question was drawn outside a card.');
}

/** The last answer the log holds, which is the one the press just filed. */
function lastAnswer(): unknown {
  const call = storage.setItem.mock.calls.filter(([key]) => key === ANSWER_LOG_KEY).at(-1);
  const log = JSON.parse(call?.[1] ?? '[]') as readonly unknown[];
  return log.at(-1);
}

beforeEach(() => {
  clock.at = THE_MORNING;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(SEEDED_SEASON) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
});

describe('the day the gardener is asked what their plant looks like', () => {
  it('asks the crop record own question, and offers two answers to it', async () => {
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    expect(screen.getByText(PROMPT)).toBeTruthy();
    expect(screen.getByText(OBSERVATION_LABELS.seen)).toBeTruthy();
    expect(screen.getByText(OBSERVATION_LABELS.notYet)).toBeTruthy();
  });

  it('moves the plant on and opens the work its new stage asks for', async () => {
    // The whole reason this task exists, end to end. Before: the plant is
    // standing on `fruiting`, its record stops `harvest` on a look, and the
    // season offers it no picking at all. After: the gardener has said they can
    // see it, and there is picking to do.
    expect(stageOf(SEEDED_SEASON)).toBe('fruiting');
    expect(jobsFor(SEEDED_SEASON, 'harvest')).toBe(0);

    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    await press(OBSERVATION_LABELS.seen);

    await waitFor(() => {
      expect(stageOf(lastSeasonWritten() ?? SEEDED_SEASON)).toBe('harvest');
    });
    const after = lastSeasonWritten();
    if (after === null) throw new Error('Nothing was written to the device.');
    expect(jobsFor(after, 'harvest')).toBeGreaterThan(0);
    // The day they looked, which is what every `elapsed_days` gate after this
    // stage counts from.
    const planting = after.spaces
      .flatMap((space) => space.plantings)
      .find((held) => held.id === ASKED_ABOUT);
    expect(planting?.stage_entered_on).toBe(THE_DAY);
  });

  it('takes the question off the day once it has been answered', async () => {
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    await press(OBSERVATION_LABELS.seen);

    await waitFor(() => {
      expect(screen.queryByText(PROMPT)).toBeNull();
    });
  });
});

describe('the gardener who looks and cannot see it yet', () => {
  it('leaves the plant exactly where it was', async () => {
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    await press(OBSERVATION_LABELS.notYet);

    // The card goes, because the job was to go and look and they did. Nothing
    // about the garden changed, so nothing about the garden is written.
    await waitFor(() => {
      expect(screen.queryByText(PROMPT)).toBeNull();
    });
    expect(lastSeasonWritten()).toBeNull();
  });

  it('writes the answer down, so the day does not ask again tomorrow', async () => {
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    await press(OBSERVATION_LABELS.notYet);

    await waitFor(() => {
      // The last answer in the log, because the walk to the question answered
      // whatever the day put in front of the gardener first.
      const call = storage.setItem.mock.calls.filter(([key]) => key === ANSWER_LOG_KEY).at(-1);
      const log = JSON.parse(call?.[1] ?? '[]') as readonly { readonly answer: string }[];
      expect(log.at(-1)).toMatchObject({ answer: 'not-yet', taskId: QUESTION.id });
    });
  });
});

describe('where the question is drawn and what it is drawn as', () => {
  it('puts the two answers under the card rather than inside it', async () => {
    // The card measured what the other arrangement cost: in five of sixteen
    // cases the pair scrolled out of sight behind a hidden scrollbar, and a
    // gardener standing in front of the plant cannot answer a question whose
    // answers are below the fold. So they sit where every other card's answers
    // sit, and the card above them holds the question and nothing else.
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    expect(within(theCard()).queryByText(OBSERVATION_LABELS.seen)).toBeNull();
    expect(within(theCard()).queryByText(OBSERVATION_LABELS.notYet)).toBeNull();
    expect(screen.getByText(OBSERVATION_LABELS.seen)).toBeTruthy();
    expect(screen.getByText(OBSERVATION_LABELS.notYet)).toBeTruthy();
  });

  it('says the last day it can be answered rather than that nothing is written down', async () => {
    // Going out and looking at a plant is work with a real window, so it walks
    // the ordinary status ladder. `Nothing written down` was false about it: the
    // record holds everything it is going to hold until somebody looks.
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    expect(within(theCard()).queryByText(NOTHING_WRITTEN_DOWN)).toBeNull();
  });
});

describe('the gardener who is not going out this morning', () => {
  it('offers the deferral every other card offers', async () => {
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    expect(screen.getByText(NOT_TODAY)).toBeTruthy();
  });

  it('takes the question off today and leaves the garden alone', async () => {
    // A deferral is scoped to the day it was given, so it settles the card and
    // records nothing about the plant: the gardener has not looked, and the
    // engine asks again when the window it set runs out.
    await openTheDay();
    await settled();
    await workThroughToTheQuestion();

    await press(NOT_TODAY);

    await waitFor(() => {
      expect(screen.queryByText(PROMPT)).toBeNull();
    });
    expect(lastAnswer()).toMatchObject({ answer: 'not-today', taskId: QUESTION.id });
    expect(lastSeasonWritten()).toBeNull();
  });
});
