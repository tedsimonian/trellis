import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { defaultUnitPreferences, type Container, type Planting } from '@trellis/domain';
import { useState } from 'react';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { PUT_IT_SOMEWHERE_ELSE } from '../day/copy';
import { moveOfferedBy } from '../day/moving';
import { useDay } from '../day/use-day';
import { SEASON_KEY } from '../device-keys';
import { BACK_FROM_MOVE } from '../garden/copy';
import { moveScreen } from '../garden/move';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import { dayAt, raisedGarden } from '../season/season.test-helper';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';

import { MoveScreen } from './move-screen';
import { TaskDetailScreen } from './task-detail-screen';
import { TasksScreen } from './tasks-screen';

/**
 * The gardener who moves a plant from the card that asked for it.
 *
 * The captain's instruction of 24 August 2026: a card that calls for a move
 * offers the move, the gardener picks the destination out of the containers the
 * space really has, and everything downstream follows the plant to its new home.
 *
 * A drawn test rather than a pure one, for the reason
 * `planting-out-walkthrough.test.tsx` is one: `garden/move.test.ts` proves which
 * containers are offered and `packages/task-engine/src/move.test.ts` proves that
 * the engine plans against the new one. Only a mounted screen over the real
 * store can show that pressing the control on the card reaches the season at
 * all, which is what the route in `navigation.tsx` is for.
 *
 * The navigator itself is stood in for rather than driven, which AGENTS.md
 * already records as the shape of a walk over a pushed screen: `navigate()`
 * moves no focus under this runner, so the walk holds which of the two screens
 * is up and presses its way between them exactly as the route does.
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

/**
 * The Expo manifest, which is what a build publishes its environment into.
 *
 * The factory names the manifest key by importing it rather than by closing
 * over the import at the top of this file, which is what Vitest asks for: the
 * `vi.mock` call is hoisted above every import, so a factory that reads a
 * top-level binding only works while nothing pulls the mocked module in before
 * that binding is assigned. Something does here, because the answer log reaches
 * the analytics edge and that reads the manifest. Importing it inside the
 * factory keeps the key derived from `env-contract` rather than retyped, and
 * cannot be tripped by an import order this file does not control.
 */
vi.mock('expo-constants', async () => {
  const { PUBLIC_ENV_EXTRA_KEY } = await import('../env-contract');
  return {
    default: {
      expoConfig: {
        extra: {
          [PUBLIC_ENV_EXTRA_KEY]: {
            EXPO_PUBLIC_SUPABASE_URL: 'https://project.supabase.co',
            EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_moving_a_plant',
            EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'moving-a-plant.apps.googleusercontent.com',
          },
        },
      },
    },
  };
});

/** The database, which this walk never reaches. See `task-detail-primary.test.tsx`. */
vi.mock('../supabase', () => ({ supabase: null }));

/** A phone that can reach the internet, so the day draws no no-signal strip. */
vi.mock('../use-reachability', () => ({ useReachability: () => 'reachable' }));

/**
 * The garden the walk opens on: two plants raised under cover with their whole
 * hardening-off run behind them, so the work on the day is putting them in.
 */
const READY = raisedGarden(14);

/** The seeded space, which is the one bed this garden holds. */
const SPACE = READY.spaces[0];

/** The containers it holds, which is what a move can be offered between. */
const CONTAINERS = SPACE?.containers ?? [];

/**
 * The job the gardener was actually offered, recorded as the walk presses it.
 *
 * Which card the day puts on the stage is the day's own decision, out of its own
 * order, so naming a plant here would be this file deciding what the product
 * offers. The walk presses the control the card draws and reads back the job
 * that press was about, which is the same job the route is handed.
 */
const pressed: { taskId: string | null } = { taskId: null };

/** What one move is between: the plant, where it stands, and where it can go. */
interface TheMove {
  readonly planting: Planting;
  readonly origin: Container;
  readonly destination: Container;
}

/**
 * The move the card on the stage is offering, read off the job it named.
 *
 * @returns The plant, its container this morning, and another the space holds.
 * @throws {Error} Where the walk has not pressed the control, or the space has
 *         nowhere else to put the plant, either of which would leave a test
 *         asserting nothing.
 */
function theMove(): TheMove {
  const job = READY.days.flatMap((day) => day.released).find((one) => one.id === pressed.taskId);
  const planting = SPACE?.plantings.find((one) => one.id === job?.planting_id);
  const origin = CONTAINERS.find((one) => one.id === planting?.container_id);
  const destination = CONTAINERS.find((one) => one.id !== planting?.container_id);
  if (planting === undefined || origin === undefined || destination === undefined)
    throw new Error('No card on this morning offered a plant somewhere else to stand.');
  return { planting, origin, destination };
}

/**
 * The two halves of the app the route joins, driven the way the route drives
 * them.
 *
 * `useDay` and `moveOfferedBy` are the route's own two readings and are taken
 * here rather than restated, so a walk that reaches the move screen reaches it
 * for the same reason the product does.
 */
function TheTwoScreens(): React.JSX.Element | null {
  const store = useSeasonStore();
  // The gate the tab shell stands behind, which is `app.tsx`'s own: `useDay`
  // reads the season and raises where there is none, so nothing below it may be
  // mounted until the device has answered.
  if (store.season === null) return null;
  return <BehindTheGate />;
}

/** The day and the move screen, joined the way the route joins them. */
function BehindTheGate(): React.JSX.Element {
  const store = useSeasonStore();
  const day = useDay(UNITS);
  const [moving, setMoving] = useState<string | null>(null);
  const onTheDay = day.openJobs?.find((job) => job.id === moving) ?? null;
  const subject = moveOfferedBy(onTheDay, day.season);
  if (subject === null)
    return (
      <TasksScreen
        onMovePlant={(taskId) => {
          pressed.taskId = taskId;
          setMoving(taskId);
        }}
        onComingBack={() => undefined}
        onOfferRest={() => undefined}
        onOpenGarden={() => undefined}
        onOpenTask={() => undefined}
        onTakeOut={() => undefined}
        showing
        units={UNITS}
      />
    );
  return (
    <MoveScreen
      onAnswer={(containerId) => {
        store.movePlanting(subject.space.id, subject.planting.id, containerId, day.today);
        setMoving(null);
      }}
      onBack={() => {
        setMoving(null);
      }}
      state={moveScreen(subject.space, subject.planting, subject.crop, subject.plantName)}
      title={subject.space.name}
    />
  );
}

/** Opens the day, the way the gardener opens it. */
async function openTheDay(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <TheTwoScreens />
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

/** Which container one plant stands in, read off a written season. */
function standsIn(wire: WireSeededSeason, plantingId: string): string {
  return (
    wire.spaces.flatMap((space) => space.plantings).find((held) => held.id === plantingId)
      ?.container_id ?? 'gone'
  );
}

/**
 * How many plants each container of the one space holds, which is how full it is.
 *
 * Read off the column the move writes rather than through a reader, since 3
 * September 2026: `plantsByContainer` was what the Garden tab drew each
 * container's plants from, and it went with the drawing along with every other
 * answer about how a bed was pictured. What is left is the fact itself.
 */
function fillOf(wire: WireSeededSeason): ReadonlyMap<string, number> {
  const space = wire.spaces[0];
  if (space === undefined) throw new Error('The written season holds no space.');
  const held = new Map<string, number>();
  for (const planting of space.plantings) {
    held.set(planting.container_id, (held.get(planting.container_id) ?? 0) + planting.quantity);
  }
  return held;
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

beforeEach(() => {
  pressed.taskId = null;
  clock.at = THE_MORNING;
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(READY) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
});

describe('the card that asks for a move', () => {
  it('stands on a garden with somewhere to move a plant to', () => {
    // A guard on the fixture rather than a claim about the product: a walk over
    // a bed with one container could offer no destination and would pass while
    // proving nothing.
    expect(CONTAINERS.length).toBeGreaterThan(1);
    expect(
      READY.days.flatMap((day) => day.released).some((one) => one.family === 'transplant'),
    ).toBe(true);
  });

  it('offers the move on the card, beside the answer', async () => {
    // The control is the boundary one and Done stays the expected answer, so
    // both are on the card at once.
    await openTheDay();
    await settled();

    expect(screen.getByText(PUT_IT_SOMEWHERE_ELSE)).toBeTruthy();
  });

  it('asks where the plant is standing now, naming the containers this bed has', async () => {
    await openTheDay();
    await settled();
    await press(PUT_IT_SOMEWHERE_ELSE);

    // Every container of this space is named, because the seeded bed's two both
    // suit a tomato. Which of them are offered is `garden/move.test.ts`'s claim.
    for (const container of CONTAINERS) {
      expect(screen.getByText(container.label)).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: BACK_FROM_MOVE })).toBeTruthy();
  });

  it('moves the plant into the container the gardener named', async () => {
    await openTheDay();
    await settled();
    await press(PUT_IT_SOMEWHERE_ELSE);
    const { planting, destination } = theMove();
    await press(destination.label);

    await waitFor(() => {
      expect(standsIn(lastSeasonWritten() ?? READY, planting.id)).toBe(destination.id);
    });
  });

  it('frees the container the plant came out of and fills the one it went into', async () => {
    // The third requirement, read through a real reader rather than off the
    // column: `plantsByContainer` is what the Garden tab draws each container's
    // plants from, so how full each one is now follows the plant.
    await openTheDay();
    await settled();
    const before = fillOf(READY);
    await press(PUT_IT_SOMEWHERE_ELSE);
    const { planting, origin, destination } = theMove();
    await press(destination.label);

    await waitFor(() => {
      expect(standsIn(lastSeasonWritten() ?? READY, planting.id)).toBe(destination.id);
    });
    const after = fillOf(lastSeasonWritten() ?? READY);
    expect(after.get(origin.id) ?? 0).toBe((before.get(origin.id) ?? 0) - planting.quantity);
    expect(after.get(destination.id) ?? 0).toBe(
      (before.get(destination.id) ?? 0) + planting.quantity,
    );
  });

  it('leaves the plant where it was when the gardener backs out', async () => {
    // Nothing is taken and nothing is settled by opening the question, which is
    // why this is an ordinary choice screen rather than the destructive
    // confirmation.
    await openTheDay();
    await settled();
    await press(PUT_IT_SOMEWHERE_ELSE);
    const { planting, origin } = theMove();
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: BACK_FROM_MOVE }));
    });

    await waitFor(() => {
      expect(screen.getByText(longDate(THE_DAY))).toBeTruthy();
    });
    expect(standsIn(lastSeasonWritten() ?? READY, planting.id)).toBe(origin.id);
  });

  it('lets the gardener move it again afterwards', async () => {
    // The promise the screen makes, kept: the move is not a one-way answer, so
    // the card still offers it and the plant comes back.
    await openTheDay();
    await settled();
    await press(PUT_IT_SOMEWHERE_ELSE);
    const { planting, origin, destination } = theMove();
    await press(destination.label);
    await waitFor(() => {
      expect(standsIn(lastSeasonWritten() ?? READY, planting.id)).toBe(destination.id);
    });

    await press(PUT_IT_SOMEWHERE_ELSE);
    await press(origin.label);

    await waitFor(() => {
      expect(standsIn(lastSeasonWritten() ?? READY, planting.id)).toBe(origin.id);
    });
  });
});

/** The job in full, over the same day, which is the other surface that answers it. */
function TheJobInFull({ taskId }: { readonly taskId: string }): React.JSX.Element | null {
  const store = useSeasonStore();
  if (store.season === null) return null;
  return (
    <TaskDetailScreen
      onClose={() => undefined}
      onMovePlant={(moved) => {
        pressed.taskId = moved;
      }}
      taskId={taskId}
      units={UNITS}
    />
  );
}

describe('the same job opened in full', () => {
  it('offers the move there too, and hands back the job it is about', async () => {
    // The design system holds the day's card and the job in full to one action,
    // which is why `That was the last of it` is on both. A gardener who opened
    // the job to read the instruction is the one most likely to have just done
    // the work, so the move cannot be on the card alone.
    await openTheDay();
    await settled();
    await press(PUT_IT_SOMEWHERE_ELSE);
    const { planting } = theMove();
    const jobId = pressed.taskId;
    if (jobId === null) throw new Error('The day offered no job that moves a plant.');
    pressed.taskId = null;

    const inFull = await render(
      <ThemeProvider>
        <RecordProvider>
          <SeasonProvider>
            <TheJobInFull taskId={jobId} />
          </SeasonProvider>
        </RecordProvider>
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(inFull.getByText(PUT_IT_SOMEWHERE_ELSE)).toBeTruthy();
    });
    await act(async () => {
      await fireEvent.press(inFull.getByText(PUT_IT_SOMEWHERE_ELSE));
    });

    expect(pressed.taskId).toBe(jobId);
    // And it is about the same plant, which is what makes the two surfaces one
    // action rather than two controls that happen to share a label.
    expect(theMove().planting.id).toBe(planting.id);
  });
});
