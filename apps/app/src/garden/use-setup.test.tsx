import type { UnitPreferences } from '@trellis/domain';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SEASON_KEY } from '../device-keys';
import type { WireSeededSeason } from '../generated/seeded-season';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { SEEDED_SEASON } from '../generated/seeded-season';
import { Pressable } from '../ui/pressable';
import { SeasonProvider, useSeasonStore } from '../use-season';
import { useSetup } from './use-setup';

/**
 * What happens when two plants are marked before either render lands.
 *
 * Finding 9 of the code-practices audit of 2026-08-10. `mark` used to fold the
 * new mark into the set the card was drawn from, so a second mark in the same
 * tick started from the set before the first and erased it. The audit's own
 * words: it is one "mark all" button, one undo or one batched retry away from
 * being real.
 *
 * The claim survived the mark moving off that hook and onto the planting on
 * 20 August 2026, and it survived the mark moving off the Garden tab and onto
 * the setup screen on 3 September 2026. The fold is the season store's, and what
 * is proved here is that the screen's own tap goes through it: the store folds
 * from what React holds, so two taps in one tick keep both answers in the garden
 * and in the write that follows it.
 *
 * The plantings are the gardener's real ones rather than invented ids, because a
 * mark against a planting that does not exist would prove the store works and
 * not that the card does.
 */

/** How the probe drives the hook, and what the assertions read back. */
const BOTH = 'both';
const READY = 'ready';

/** Stated rather than read off the device, because nothing here reads a figure. */
const UNITS: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** The space the two plants stand in, and the two plants, out of the seeded garden. */
const SPACE = SEEDED_SEASON.spaces[0];
const [FIRST_PLANTING, SECOND_PLANTING] = (SPACE?.plantings ?? []).map((planting) => planting.id);

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's control is the app's own `Pressable`, which reads the palette so
 * that it can draw its focus ring, so this file needs a theme to render at all.
 * `use-theme` is the platform half, device storage and the light sensor, and
 * both are proved elsewhere; replacing it keeps this file about the store.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Device storage, replaced per test so one test cannot see another's writes. */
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
 * A screen that marks two plants in one press.
 *
 * Both start at `not_said`, which is every planting's default, so both moves are
 * the first tap on their own card.
 */
function Probe(): React.JSX.Element {
  const setup = useSetup(SPACE?.id ?? '', UNITS);
  return (
    <>
      <Text testID={READY}>{setup.setup === null ? 'reading' : 'ready'}</Text>
      <Pressable
        testID={BOTH}
        onPress={() => {
          setup.mark(FIRST_PLANTING ?? '', 'not_said');
          setup.mark(SECOND_PLANTING ?? '', 'not_said');
        }}
      />
    </>
  );
}

/**
 * The probe, once the device has answered with a garden.
 *
 * `useSetup` reads the season rather than a handle, because the screen is a
 * route over the Garden tab and the tab itself has nothing true to draw without
 * one. So the gate belongs above it here exactly as `app.tsx` puts it above the
 * tab shell.
 */
function Gate(): React.JSX.Element | null {
  return useSeasonStore().season === null ? null : <Probe />;
}

/** The season in the most recent write to the season's own key. */
function lastSeason(): WireSeededSeason {
  const call = storage.setItem.mock.calls.filter((made) => made[0] === SEASON_KEY).at(-1);
  expect(call).toBeDefined();
  return JSON.parse(String(call?.[1])) as WireSeededSeason;
}

/** Which plants the last stored garden says the gardener has the container for. */
function ownedContainers(): readonly string[] {
  return lastSeason()
    .spaces.flatMap((space) => space.plantings)
    .filter((planting) =>
      planting.supply_marks.some((row) => row.supply === 'container' && row.mark === 'have_it'),
    )
    .map((planting) => planting.id);
}

/** Mounts the probe on the seeded garden and waits for the device to answer. */
async function open(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <SeasonProvider>
          <Gate />
        </SeasonProvider>
      </RecordProvider>
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(READY)).toHaveTextContent('ready');
  });
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockImplementation((key) =>
    Promise.resolve(key === SEASON_KEY ? JSON.stringify(SEEDED_SEASON) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener marking two plants in one tick', () => {
  it('keeps both, in the garden and on the device', async () => {
    // The garden the app opens on has to have two plants in it for this to be a
    // test of anything.
    expect(SECOND_PLANTING).toBeDefined();

    await open();
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(ownedContainers()).toStrictEqual([String(FIRST_PLANTING), String(SECOND_PLANTING)]);
    });
  });

  it('writes nothing until a plant is marked', async () => {
    await open();

    // What was just read is what the device already holds.
    expect(storage.setItem.mock.calls.filter((made) => made[0] === SEASON_KEY)).toStrictEqual([]);
  });
});
