import type { Container } from '@trellis/domain';
import { capacityFor } from '@trellis/task-engine';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEASON_KEY } from '../device-keys';
import { SEEDED_SEASON, type WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import { AddMoreScreen } from '../screens/add-more-screen';
import { ThemeProvider } from '../theme';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { noRoomHereLine, ONE_MORE, THAT_IS_HOW_MANY_MORE } from './copy';
import { curatedCrop, SEEDED_SPACE } from './garden.test-helper';
import { useAddMore } from './use-add-more';

/**
 * The gardener who adds more plants to a group, end to end.
 *
 * The captain's playtest of 11 September 2026 asked for the stepper to become "a
 * button to 'add more'", for the form behind it to "inform the user if adding
 * more may cause issues with the current container or not", and for the last
 * half of it: "once we accept the AI can take the new information into account".
 *
 * A drawn test rather than a pure one, for the reason
 * `moving-a-plant-walkthrough.test.tsx` is one. `add-more.test.ts` proves what
 * the container makes of a number and `capacity.test.ts` proves the judgement
 * under it, and neither of them can show that the control under the warning
 * really reaches the season: `useAddMore` folds a delta through `setCount`, and
 * only a mounted screen over the real store can press that.
 *
 * The season the walk reads back is the whole of what "the AI can take the new
 * information into account" rests on, because every plan this product builds is
 * replayed from that garden: the account hears the same figure as the `count`
 * edit, and the next flow that fetches a forecast rebuilds around the counts
 * then standing.
 *
 * The bed is the seeded garden's own, where three crops already share one raised
 * bed, so the form opens on the warning rather than on the roomy sentence. That
 * is the case worth walking: **a warning is not a refusal**, so the control
 * under it has to plant them anyway.
 */

/** A phone that reserves nothing for itself, so nothing is drawn off screen. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => NO_INSETS,
}));

/**
 * The palette, fixed rather than read off a light sensor and device storage.
 *
 * Every control on this screen reads the palette so that it can draw its focus
 * ring, so the file needs a theme to render at all; replacing the platform half
 * keeps it about the count.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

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

/** The bed the seeded garden holds, and the plant this walk adds to. */
const SPACE = SEEDED_SEASON.spaces[0];
const PLANTING = (SPACE?.plantings ?? []).find((planting) => planting.crop_slug === 'basil');

/** What the group stands at before the walk presses anything. */
const STANDING = PLANTING?.quantity ?? 0;

/**
 * The thing in the bed the basil stands in, off the real season.
 *
 * Stated as a failure rather than a fallback, which is `garden.test-helper.ts`'s
 * own rule: a seeded garden that stops holding this plant is a fixture that
 * needs rebuilding rather than one to quietly substitute something for.
 *
 * @returns The container.
 */
function theBed(): Container {
  const held = (SEEDED_SPACE?.containers ?? []).find(
    (container) => container.id === PLANTING?.container_id,
  );
  if (held === undefined) throw new Error('The seeded garden holds no bed for the basil.');
  return held;
}

/** How many more the walk asks for, which is two presses above what the form opens on. */
const ASKED_FOR = 3;

/**
 * Which fact the bed's own room was counted from.
 *
 * Read back off `capacityFor` rather than written down, for the reason every
 * figure in `add-more.test.ts` is read back: the sentence under test is that
 * judgement said in words, so a basis typed in here would be this file holding
 * a second opinion about the seeded bed.
 */
const BASIS = capacityFor({
  container: theBed(),
  crop: curatedCrop('basil'),
  sharing: (SEEDED_SPACE?.plantings ?? []).filter(
    (planting) => planting.container_id === theBed().id,
  ).length,
}).basis;

/** The form, wired to the real hook exactly as `AddMoreRoute` wires it. */
function Form(): React.JSX.Element | null {
  const asked = useAddMore(SPACE?.id ?? '', PLANTING?.id ?? '');
  if (asked.form === null) return null;
  return (
    <AddMoreScreen
      form={asked.form}
      onAdd={asked.add}
      onAdding={asked.adding}
      onBack={() => undefined}
    />
  );
}

/**
 * The form, once the device has answered with a garden.
 *
 * `useAddMore` reads the season rather than a handle, because the route is
 * pushed over the Garden tab and the tab has nothing true to draw without one,
 * so the gate belongs above it here exactly as `app.tsx` puts it above the tab
 * shell.
 */
function Opened(): React.JSX.Element | null {
  return useSeasonStore().season === null ? null : <Form />;
}

/** The season in the most recent write to the season's own key. */
function lastSeason(): WireSeededSeason {
  const call = storage.setItem.mock.calls.filter((made) => made[0] === SEASON_KEY).at(-1);
  expect(call).toBeDefined();
  return JSON.parse(String(call?.[1])) as WireSeededSeason;
}

/** What the last stored garden says the group stands at. */
function storedCount(): number {
  const planting = lastSeason()
    .spaces.flatMap((space) => space.plantings)
    .find((row) => row.id === PLANTING?.id);
  expect(planting).toBeDefined();
  return planting?.quantity ?? 0;
}

/** Mounts the form on the seeded garden and waits for the device to answer. */
async function open(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <Opened />
        </SeasonProvider>
      </RecordProvider>
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByRole('button', { name: THAT_IS_HOW_MANY_MORE })).toBeTruthy();
  });
}

/** One press of the counted field's own increment. */
async function oneMore(): Promise<void> {
  await fireEvent.press(screen.getByRole('button', { name: ONE_MORE }));
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockImplementation((key) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(SEEDED_SEASON) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener adding more plants to a group', () => {
  it('says what the container would make of it, and moves with the count', async () => {
    // The bed has to hold the plant for this to be a walk over anything.
    expect(PLANTING).toBeDefined();

    await open();

    // What the form opens on, which is one more than the group already has.
    expect(screen.getByText(noRoomHereLine(STANDING + 1, BASIS))).toBeTruthy();

    await oneMore();
    await oneMore();

    // The same sentence about a bigger total: the warning is the one thing on
    // this screen that reads the number above it.
    expect(screen.getByText(noRoomHereLine(STANDING + ASKED_FOR, BASIS))).toBeTruthy();
  });

  it('writes nothing until the form is committed', async () => {
    await open();
    await oneMore();
    await oneMore();

    // Asking is not answering: the note over the control says what would happen
    // rather than what has, so nothing about the garden has moved.
    expect(storage.setItem.mock.calls.filter((made) => made[0] === SEASON_KEY)).toStrictEqual([]);
  });

  it('plants them anyway over a container that says there is no room', async () => {
    await open();
    await oneMore();
    await oneMore();

    await fireEvent.press(screen.getByRole('button', { name: THAT_IS_HOW_MANY_MORE }));

    // The count the season holds, which is what every plan this product builds
    // is replayed from. Added to what stood there rather than replacing it.
    await waitFor(() => {
      expect(storedCount()).toBe(STANDING + ASKED_FOR);
    });

    // And the form is drawn from the season React is holding, so the sentence
    // over the control now counts from the bigger group: the garden really moved
    // rather than only the write behind it.
    expect(screen.getByText(noRoomHereLine(STANDING + ASKED_FOR + ASKED_FOR, BASIS))).toBeTruthy();
  });
});
