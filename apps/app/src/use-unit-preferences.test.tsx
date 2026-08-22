import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { UnitPreferences } from '@trellis/domain';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from './theme';
import { Pressable } from './ui/pressable';
import { UNIT_PREFERENCES_KEY } from './device-keys';
import { useUnitPreferences } from './use-unit-preferences';

/**
 * The store behind the two unit rows, which is an account setting with a copy on
 * the device.
 *
 * Two things are held here and each one has cost a gardener something.
 *
 * **Both settings changing before either render lands.** Finding 9 of the
 * code-practices audit of 2026-08-10. Each setter used to build its next value
 * from the render's own snapshot, so two changes in one tick both read the value
 * from before either of them, and the second overwrote the first. No screen
 * reaches it today, because each settings row is its own tap.
 *
 * **The choice reaching the account.** The settings audit of 22 August 2026: the
 * rows wrote to the device and to nothing else, so the server rendered every
 * notification from two columns nobody had ever written. What is held here is
 * the whole of that write path: the seed onto an account that has said nothing,
 * a change going up, an account that already holds an answer being drawn rather
 * than overwritten, an answer arriving after the gardener has pressed something,
 * and a failed change going back where the account still has it.
 */

/** How the probe presses both settings at once, and what the assertions read back. */
const BOTH = 'both';
const LENGTH = 'length';
const TEMPERATURE = 'temperature';
const FAILED = 'failed';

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
 * The account, replaced per test the way device storage is.
 *
 * The two calls and nothing else. `unit-preferences-account.ts` is the wiring
 * around a Supabase client and holds no rule of its own, so standing one up here
 * would prove nothing about the store and would need a project to talk to.
 */
const account = {
  read: vi.fn<() => Promise<UnitPreferences | null>>(),
  write: vi.fn<(preferences: UnitPreferences) => Promise<void>>(),
};

vi.mock('./unit-preferences-account', () => ({
  readUnitPreferences: () => account.read(),
  writeUnitPreferences: (preferences: UnitPreferences) => account.write(preferences),
}));

/** What the copy on the device holds when a test says nothing else. */
const ON_THE_DEVICE: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** What the gardener's one press moves both settings to. */
const PRESSED: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/**
 * A third answer, which is neither the copy nor the press.
 *
 * It has to be a third one: an account answering what the device already held
 * would be discarded by the store's own equality check, so a test using it would
 * pass whether or not the rule under it exists.
 */
const ANSWERED_ELSEWHERE: UnitPreferences = { length: 'imperial', temperature: 'celsius' };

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
      <Text testID={FAILED}>{units.saveFailed ? 'yes' : 'no'}</Text>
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
  account.read.mockReset();
  account.write.mockReset();
  storage.getItem.mockResolvedValue(JSON.stringify(ON_THE_DEVICE));
  storage.setItem.mockResolvedValue(undefined);
  // The ordinary case: the account holds what this handset last saw, so nothing
  // is owed either way until the gardener presses something.
  account.read.mockResolvedValue(ON_THE_DEVICE);
  account.write.mockResolvedValue(undefined);
});

/** Draws the probe and waits for the store to settle on what it opened with. */
async function open(shows: string): Promise<void> {
  await render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(LENGTH)).toHaveTextContent(shows);
  });
}

describe('the gardener changing both unit settings in one tick', () => {
  it('keeps both, on screen and on the account', async () => {
    await open('imperial');

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    });
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');

    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(PRESSED);
    });
    // And the copy on the device follows the account rather than leading it, so
    // the next launch opens on the answer without waiting for the network.
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, JSON.stringify(PRESSED));
    });
  });

  it('writes nothing at all until the gardener changes something', async () => {
    await open('imperial');

    // What was just read is what the device and the account both already hold.
    // Writing either back would be a pointless write on every launch.
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(account.write).not.toHaveBeenCalled();
  });
});

describe('an account nobody has answered for', () => {
  it('is given what the phone has been showing all along', async () => {
    // Both columns null, which is what migration 0035 made the row able to say
    // and what every account created before this write path existed now reads
    // as. The seed is the phone's own default for its region, which is the value
    // the gardener has already been reading, and migration 0009 asked for it in
    // writing.
    account.read.mockResolvedValue(null);

    await open('imperial');

    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(ON_THE_DEVICE);
    });
    // Nothing is drawn differently and the device copy is already this, so the
    // seed costs one call and no second write.
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('is left alone when it could not be reached at all', async () => {
    // A phone with no signal cannot tell an account that answered something else
    // from one that answered nothing, and seeding over the first would erase a
    // choice. So it writes nothing and draws the copy.
    account.read.mockRejectedValue(new Error('no signal'));

    await open('imperial');

    expect(account.write).not.toHaveBeenCalled();
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
  });
});

describe('an account that already holds an answer', () => {
  it('is what the gardener reads, not what this handset last saw', async () => {
    // The whole point of moving the choice off the device: it belongs to the
    // gardener, so it comes back on a phone that has never seen it, and it comes
    // back after a sign-out has cleared the copy.
    storage.getItem.mockResolvedValue(null);
    account.read.mockResolvedValue(PRESSED);

    await open('metric');

    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(account.write).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, JSON.stringify(PRESSED));
    });
  });
});

describe('the gardener answering before the account has', () => {
  it('keeps what they pressed and sends it up, rather than being overruled', async () => {
    // A slow account read landing after a press must not put the row back. They
    // pressed it after reading it, and the write is already carrying their
    // answer up. The device copy is the region default here, so the account's
    // answer really would have replaced what they pressed.
    let answerTheAccount: (preferences: UnitPreferences) => void = () => undefined;
    account.read.mockReturnValue(
      new Promise<UnitPreferences>((resolve) => {
        answerTheAccount = resolve;
      }),
    );

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    // Awaited inside `act`, so the store's own continuation after the read has
    // run by the time the assertions below look at the screen.
    await act(async () => {
      answerTheAccount(ANSWERED_ELSEWHERE);
      await Promise.resolve();
    });

    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(PRESSED);
    });
  });
});

describe('a change that did not reach the account', () => {
  it('goes back to what the account still holds, and says so', async () => {
    account.write.mockRejectedValue(new Error('refused'));

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    // The mark goes back where the account has it, which is the design system's
    // rule for an account setting: moving it and then moving it back would tell
    // the gardener the change happened.
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
    // And the copy on the device is untouched, because it is a copy of what the
    // account holds and the account holds the old answer.
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('is one attempt per answer, so the failed state does not write again', async () => {
    account.write.mockRejectedValue(new Error('refused'));

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });

    expect(account.write).toHaveBeenCalledTimes(1);
  });
});
