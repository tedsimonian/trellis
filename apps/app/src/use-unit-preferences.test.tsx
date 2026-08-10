import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from './theme';
import { Pressable } from './ui/pressable';
import { UNIT_PREFERENCES_KEY } from './unit-preferences';
import { useUnitPreferences } from './use-unit-preferences';

/**
 * What happens when both unit settings change before either render lands.
 *
 * Finding 9 of the code-practices audit of 2026-08-10. Each setter used to build
 * its next value from the render's own snapshot, so two changes in one tick both
 * read the value from before either of them, and the second overwrote the first.
 * It went to device storage that way too, which is the half that costs the
 * gardener something.
 *
 * No screen reaches it today, because each settings row is its own tap. It is
 * one row that changes both, one undo, or one batched retry away from being
 * real, and nothing about the old shape said so. This is the test that says so.
 */

/** How the probe presses both settings at once, and what the assertions read back. */
const BOTH = 'both';
const LENGTH = 'length';
const TEMPERATURE = 'temperature';

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's control is the app's own `Pressable`, which reads the palette so
 * that it can draw its focus ring, so this file needs a theme to render at all.
 * `use-theme` is the platform half, device storage and the light sensor, and
 * both are proved elsewhere; replacing it keeps this file about the store.
 */
vi.mock('./use-theme', () => ({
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
 * A screen holding the two settings, with one control that changes both.
 *
 * One press is one tick, which is the whole subject. Two presses would prove
 * nothing: the old shape handled those correctly.
 */
function Probe(): React.JSX.Element {
  const units = useUnitPreferences();
  return (
    <>
      <Text testID={LENGTH}>{units.preferences.length}</Text>
      <Text testID={TEMPERATURE}>{units.preferences.temperature}</Text>
      <Pressable
        testID={BOTH}
        onPress={() => {
          units.setLength('metric');
          units.setTemperature('celsius');
        }}
      />
    </>
  );
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(
    JSON.stringify({ length: 'imperial', temperature: 'fahrenheit' }),
  );
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener changing both unit settings in one tick', () => {
  it('keeps both, on screen and on the device', async () => {
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    });

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    });
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');

    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(
        UNIT_PREFERENCES_KEY,
        JSON.stringify({ length: 'metric', temperature: 'celsius' }),
      );
    });
  });

  it('writes nothing at all until the gardener changes something', async () => {
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    });

    // What was just read is what the device already holds. Writing it back would
    // be a pointless write on every launch.
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
