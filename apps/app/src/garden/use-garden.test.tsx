import type { UnitPreferences } from '@trellis/domain';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MARKS_KEY } from '../device-keys';
import { RecordProvider } from '../record/provider';
import { ThemeProvider } from '../theme';
import { loadSeason } from '../day/season';
import { SeededSeasonProvider } from '../use-season.test-helper';
import { Pressable } from '../ui/pressable';
import { gardenOf } from './garden';
import { type SupplyMarks } from './marks';
import { useGarden } from './use-garden';

/**
 * What happens when two plants are marked before either render lands.
 *
 * Finding 9 of the code-practices audit of 2026-08-10. `mark` used to fold the
 * new mark into the set the card was drawn from, so a second mark in the same
 * tick started from the set before the first and erased it, in React state and
 * in device storage alike. The audit's own words: it is one "mark all" button,
 * one undo or one batched retry away from being real.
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

/** Two plantings out of the seeded garden, which is what a card would be marking. */
const [FIRST_PLANTING, SECOND_PLANTING] = gardenOf(loadSeason()).spaces.flatMap((space) =>
  space.plantings.map((planting) => planting.id),
);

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
  const garden = useGarden(UNITS);
  return (
    <>
      <Text testID={READY}>{garden.screen === null ? 'reading' : 'ready'}</Text>
      <Pressable
        testID={BOTH}
        onPress={() => {
          garden.mark(FIRST_PLANTING ?? '', 'not_said');
          garden.mark(SECOND_PLANTING ?? '', 'not_said');
        }}
      />
    </>
  );
}

/**
 * The marks in the most recent write.
 *
 * The key is asserted here rather than in each test: every write in this file is
 * the same store, and one under another key would be a different defect.
 *
 * @returns What was written.
 */
function lastWrittenMarks(): SupplyMarks {
  const call = storage.setItem.mock.calls.at(-1);
  expect(call?.[0]).toBe(MARKS_KEY);
  return JSON.parse(String(call?.[1])) as SupplyMarks;
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(JSON.stringify({}));
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener marking two plants in one tick', () => {
  it('keeps both, on the device', async () => {
    // The garden the app opens on has to have two plants in it for this to be a
    // test of anything.
    expect(SECOND_PLANTING).toBeDefined();

    await render(
      <ThemeProvider>
        <RecordProvider>
          <SeededSeasonProvider>
            <Probe />
          </SeededSeasonProvider>
        </RecordProvider>
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId(READY)).toHaveTextContent('ready');
    });

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(lastWrittenMarks()).toStrictEqual({
        [String(FIRST_PLANTING)]: 'have_it',
        [String(SECOND_PLANTING)]: 'have_it',
      });
    });
  });

  it('writes nothing until a plant is marked', async () => {
    await render(
      <ThemeProvider>
        <RecordProvider>
          <SeededSeasonProvider>
            <Probe />
          </SeededSeasonProvider>
        </RecordProvider>
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId(READY)).toHaveTextContent('ready');
    });

    // What was just read is what the device already holds.
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
