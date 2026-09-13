import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { UnitPreferences } from '@trellis/domain';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from './theme';
import { Pressable } from './ui/pressable';
import { UNIT_PREFERENCES_KEY, UNIT_PRESS_KEY } from './device-keys';
import { deviceUnitPreferences, type UnitWriteOutcome } from './unit-preferences';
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
 *
 * **A press never going quiet.** Three states the first shape dropped one in,
 * each a review finding of the same day. A press made where the account could
 * not be reached at all; a press refused while the account still said nothing,
 * which the store had been reading as a seed nobody asked for; and a row
 * changed and changed straight back inside one round trip, which left the
 * account holding the discarded answer and the next launch drawing it over the
 * gardener.
 *
 * **The device copy keeping up with the account.** Two rows pressed inside one
 * round trip start a write each, so every landing after the first is disarmed by
 * a later press. The copy was refreshed from the write's own handler, which
 * skipped it on each of those, so the account settled correctly and this handset
 * went on holding the value it opened with.
 *
 * **The launch probe being gone.** Migration 0035 creates the write path, and
 * both hosted projects hold it: `pnpm db:drift` on 29 August 2026 reports each
 * level at 45 migrations. So the store no longer asks whether the account can
 * hold the answer before reading the row, and what a project without 0035 would
 * now do is held here too, which is refuse the write out loud.
 *
 * **A press made with no signal.** A garden is a place with no signal in it, so
 * this is the ordinary case rather than a corner, and until 29 August 2026 it
 * was the one press the store threw away: the write was attempted against an
 * account that could not be reached, it failed, and the row was put back under a
 * card. It is queued now, and what is held here is the whole of that queue: a
 * press kept and said nothing about, the same press sent when signal comes back,
 * a press the account itself refuses being said once rather than on every retry,
 * a press surviving the app being closed, and a press settled onto the device
 * where the account turns out to have nowhere to put it.
 */

/** How the probe presses both settings at once, and what the assertions read back. */
const BOTH = 'both';
const LENGTH = 'length';
const TEMPERATURE = 'temperature';
const FAILED = 'failed';

/**
 * Whether the store has answered at all, which is what `app.tsx` draws a bare
 * canvas while it waits for.
 */
const READY = 'ready';

/** The two controls that move length alone, so one row can be pressed twice. */
const TO_METRIC = 'to metric';
const TO_IMPERIAL = 'to imperial';

/**
 * How many writes one chain of presses may start before the test gives up.
 *
 * The longest chain here settles in three, so this is a bound on a store that
 * never converges rather than an expectation of a count: it turns that defect
 * into a failed assertion instead of a run that hangs.
 */
const WRITES_BEFORE_GIVING_UP = 8;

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
  removeItem: vi.fn<(key: string) => Promise<void>>(),
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => storage.setItem(key, value),
    removeItem: (key: string) => storage.removeItem(key),
  },
}));

/**
 * The two watches that buy a spent attempt another one, driven by the test.
 *
 * They are the real app's own: one module-scope reachability watch and one
 * module-scope clock, both subscribed to through `useSyncExternalStore`. Their
 * real halves reach the manifest, a network probe and a timer, none of which
 * belongs in a test about a store, so what is replaced is the platform and what
 * is kept is the shape: a value the store subscribes to, which the test moves.
 */
const watches = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const held = { reachability: 'reachable', clock: new Date('2026-08-29T09:00:00.000Z') };
  return {
    held,
    subscribe: (onChange: () => void): (() => void) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    /** Signal comes back, which is the transition the queue exists for. */
    signalReturns(): void {
      held.reachability = held.reachability === 'reachable' ? 'unreachable' : 'reachable';
      for (const onChange of [...listeners]) onChange();
    },
    /** The app comes back to the gardener's hand, which reads the clock again. */
    pickedUpAgain(): void {
      held.clock = new Date(held.clock.getTime() + 60_000);
      for (const onChange of [...listeners]) onChange();
    },
  };
});

vi.mock('./use-reachability', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useReachability: () => useSyncExternalStore(watches.subscribe, () => watches.held.reachability),
  };
});

vi.mock('./use-clock', async () => {
  const { useSyncExternalStore } = await import('react');
  return { useClock: () => useSyncExternalStore(watches.subscribe, () => watches.held.clock) };
});

/**
 * The account, replaced per test the way device storage is.
 *
 * The three calls and nothing else. `unit-preferences-account.ts` is the wiring
 * around a Supabase client, so standing one up here would need a project to talk
 * to. What each of those calls makes of a real reply is proved in
 * `unit-preferences-account.test.ts`, over the shapes the client itself answers
 * with, and the rule under it in `unit-preferences.test.ts` where it lives,
 * which is which replies are the server answering at all.
 */
const account = {
  read: vi.fn<() => Promise<UnitPreferences | null>>(),
  write: vi.fn<(preferences: UnitPreferences) => Promise<UnitWriteOutcome>>(),
};

/** The account took it. */
const STORED: UnitWriteOutcome = { kind: 'stored' };

/**
 * The account itself would not take it, which is the one failure a gardener is
 * told about.
 */
const REFUSED: UnitWriteOutcome = { kind: 'refused', reason: 'the account said no' };

/**
 * The request stopped in front of the account, which is the ordinary state of a
 * phone in a garden and is said to nobody.
 */
const NEVER_ARRIVED: UnitWriteOutcome = { kind: 'unreachable', reason: 'no signal' };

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
 * One press is one tick, which is one of the subjects here. The two controls
 * beside it move length alone, because changing one row and changing it straight
 * back is two presses of one row and is the only way to reach the account
 * holding an answer the gardener has since discarded.
 */
function Probe(): React.JSX.Element {
  const units = useUnitPreferences();
  return (
    <>
      <Text testID={LENGTH}>{units.preferences.length}</Text>
      <Text testID={TEMPERATURE}>{units.preferences.temperature}</Text>
      <Text testID={FAILED}>{units.saveFailed ? 'yes' : 'no'}</Text>
      <Text testID={READY}>{units.ready ? 'yes' : 'no'}</Text>
      <Pressable
        testID={BOTH}
        onPress={() => {
          units.setLength('metric');
          units.setTemperature('celsius');
        }}
      />
      <Pressable
        testID={TO_METRIC}
        onPress={() => {
          units.setLength('metric');
        }}
      />
      <Pressable
        testID={TO_IMPERIAL}
        onPress={() => {
          units.setLength('imperial');
        }}
      />
    </>
  );
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.removeItem.mockReset();
  account.read.mockReset();
  account.write.mockReset();
  // The copy of the account's answer, and no press waiting for one. A test that
  // wants a press kept from an earlier launch says so with `pressKeptFrom`.
  storage.getItem.mockImplementation((key) =>
    Promise.resolve(key === UNIT_PREFERENCES_KEY ? JSON.stringify(ON_THE_DEVICE) : null),
  );
  storage.setItem.mockResolvedValue(undefined);
  storage.removeItem.mockResolvedValue(undefined);
  // The ordinary case: the account holds what this handset last saw, so nothing
  // is owed either way until the gardener presses something.
  account.read.mockResolvedValue(ON_THE_DEVICE);
  account.write.mockResolvedValue(STORED);
  watches.held.reachability = 'reachable';
});

/** A handset opening on a press an earlier launch could not send. */
function pressKeptFrom(press: UnitPreferences): void {
  storage.getItem.mockImplementation((key) =>
    Promise.resolve(
      key === UNIT_PREFERENCES_KEY ? JSON.stringify(ON_THE_DEVICE) : JSON.stringify(press),
    ),
  );
}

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
    //
    // A mixed answer rather than metric and Celsius, for a reason about this
    // machine rather than about the store: `deviceUnitPreferences()` reads the
    // host's own locale, so with nothing in storage the copy is metric and
    // Celsius on a metric machine, the account would be answering what the phone
    // already held, and the write below would never fire.
    storage.getItem.mockResolvedValue(null);
    account.read.mockResolvedValue(ANSWERED_ELSEWHERE);

    await open('imperial');

    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(
        UNIT_PREFERENCES_KEY,
        JSON.stringify(ANSWERED_ELSEWHERE),
      );
    });
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(account.write).not.toHaveBeenCalled();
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

describe('a change the account itself refused', () => {
  it('keeps the press on the rows and says the account would not take it', async () => {
    // The press is not put back any more. It is the gardener's own latest
    // answer, it is kept on this phone, and it is still owed to the account, so
    // putting the rows back would be the product discarding an answer it has
    // undertaken to send. What the card says moved with it: it names what the
    // rows read and where that answer has got to.
    account.write.mockResolvedValue(REFUSED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    // The press is kept, so a phone closed here opens on it and still owes it.
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(UNIT_PRESS_KEY, JSON.stringify(PRESSED));
    });
    // The copy of the account's own answer is untouched, because the account
    // still holds the old one.
    expect(storage.setItem).not.toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, JSON.stringify(PRESSED));
  });

  it('is one attempt per answer, so the failed state does not write again', async () => {
    account.write.mockResolvedValue(REFUSED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });

    expect(account.write).toHaveBeenCalledTimes(1);
  });

  it('is said once rather than on every retry', async () => {
    // The queue offers what is owed again whenever something buys an attempt,
    // and a project without migration 0035 refuses every one of them. Each of
    // those is one request rather than a request per render, and the gardener is
    // told once: the card is already up and nothing about it moves.
    account.write.mockResolvedValue(REFUSED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });

    await act(async () => {
      watches.signalReturns();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledTimes(2);
    });
    await act(async () => {
      watches.pickedUpAgain();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledTimes(3);
    });

    // One request per attempt bought, the press still owed, and the same card.
    expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
  });

  it('says nothing where the account had said nothing and nobody pressed', async () => {
    // The seed is written and refused, silently, because nobody pressed
    // anything: a seed is not a press, so it raises no card and queues against
    // nothing. Then the gardener presses, that change is refused too, and this
    // time the card says so and the press stands.
    account.read.mockResolvedValue(null);
    account.write.mockResolvedValue(REFUSED);

    await open('imperial');
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(ON_THE_DEVICE);
    });
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(storage.setItem).not.toHaveBeenCalledWith(UNIT_PRESS_KEY, expect.anything());

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
  });
});

describe('a change made where the account could not be reached', () => {
  it('is kept rather than lost, and the gardener is told nothing', async () => {
    // A garden is a place with no signal in it, so this is the ordinary case.
    // The press was thrown away here until 29 August 2026: it was sent, it
    // failed against a network that was not there, and the row was put back
    // under a card. A write that stopped in front of the account says nothing
    // about the units, so it says nothing to the gardener and the press waits.
    account.read.mockRejectedValue(new Error('no signal'));
    account.write.mockResolvedValue(NEVER_ARRIVED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(PRESSED);
    });
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    // Kept where a launch after the app was closed will find it.
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(UNIT_PRESS_KEY, JSON.stringify(PRESSED));
    });
    // And the copy of the account's own answer is untouched, because the account
    // has not taken anything.
    expect(storage.setItem).not.toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, JSON.stringify(PRESSED));
  });

  it('is sent when signal comes back, and stops being owed once it lands', async () => {
    account.read.mockRejectedValue(new Error('no signal'));
    account.write.mockResolvedValue(NEVER_ARRIVED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledTimes(1);
    });

    // Nothing retries on its own: an attempt is spent until something buys
    // another, or a press the account keeps refusing would be a request every
    // render for the rest of the session.
    await act(async () => {
      await Promise.resolve();
    });
    expect(account.write).toHaveBeenCalledTimes(1);

    account.write.mockResolvedValue(STORED);
    await act(async () => {
      watches.signalReturns();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(account.write).toHaveBeenCalledTimes(2);
    });
    expect(account.write).toHaveBeenLastCalledWith(PRESSED);
    // The account holds it, so the queue is emptied and the copy follows.
    await waitFor(() => {
      expect(storage.removeItem).toHaveBeenCalledWith(UNIT_PRESS_KEY);
    });
    expect(storage.setItem).toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, JSON.stringify(PRESSED));
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
  });

  it("is offered again when the app comes back to the gardener's hand", async () => {
    // The reachability watch only publishes a change, so a phone whose last look
    // at the network said yes and was wrong never hears one. The app returning
    // to the foreground is what covers that, and it is the same trigger every
    // other bridge in this app buys a second attempt with.
    account.read.mockRejectedValue(new Error('no signal'));
    account.write.mockResolvedValue(NEVER_ARRIVED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledTimes(1);
    });

    account.write.mockResolvedValue(STORED);
    await act(async () => {
      watches.pickedUpAgain();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(account.write).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(storage.removeItem).toHaveBeenCalledWith(UNIT_PRESS_KEY);
    });
  });
});

describe('a press kept from an earlier launch', () => {
  it('is what the rows read, and is offered to the account again', async () => {
    // The whole reason the press is kept on the device rather than in memory: a
    // gardener presses a row at the bottom of the garden and closes the app, and
    // the answer has to still be theirs on the next launch.
    pressKeptFrom(PRESSED);

    await open('metric');

    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(PRESSED);
    });
    await waitFor(() => {
      expect(storage.removeItem).toHaveBeenCalledWith(UNIT_PRESS_KEY);
    });
  });

  it('stops being owed where the account turns out to hold it already', async () => {
    // A press that landed on a launch whose device write did not, which is what
    // an outbox of one value has instead of a delivery receipt. Offering it
    // again would cost a request to be told the account already agrees.
    pressKeptFrom(ANSWERED_ELSEWHERE);
    account.read.mockResolvedValue(ANSWERED_ELSEWHERE);

    await open('imperial');

    await waitFor(() => {
      expect(storage.removeItem).toHaveBeenCalledWith(UNIT_PRESS_KEY);
    });
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(account.write).not.toHaveBeenCalled();
  });

  it('outranks what the account says, because it is the later answer', async () => {
    // The account was answered on another handset and this one is holding a
    // press nobody has heard. The press is the gardener's own latest word, so it
    // is drawn and it is what goes up.
    pressKeptFrom(PRESSED);
    account.read.mockResolvedValue(ANSWERED_ELSEWHERE);

    await open('metric');

    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(PRESSED);
    });
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
  });
});

describe('the gardener changing one row twice inside one round trip', () => {
  it('leaves the account holding what they settled on, not what they discarded', async () => {
    // Both vocabularies hold two values, so changing a row and changing it
    // straight back is two taps. The first write was already in flight, and
    // losing its result left the account holding metric while the screen said
    // imperial, with the next launch drawing metric over the gardener.
    const sent: { preferences: UnitPreferences; land: () => void }[] = [];
    account.write.mockImplementation(
      (preferences) =>
        new Promise<UnitWriteOutcome>((resolve) => {
          sent.push({
            preferences,
            land: () => {
              resolve(STORED);
            },
          });
        }),
    );

    await open('imperial');
    await fireEvent.press(screen.getByTestId(TO_METRIC));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]?.preferences).toEqual({ length: 'metric', temperature: 'fahrenheit' });

    // Nothing goes out for this press while the first write is in the air, which
    // is what `account-writes.ts` owns: two requests at once can be applied in
    // either order, and the account would then settle on whichever the server
    // took last rather than on what the gardener chose last.
    await fireEvent.press(screen.getByTestId(TO_IMPERIAL));
    await act(async () => {
      await Promise.resolve();
    });
    expect(sent).toHaveLength(1);

    await act(async () => {
      sent[0]?.land();
      await Promise.resolve();
    });

    // The account said metric while the screen said imperial, so the store owes
    // it the answer that stands.
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    expect(sent[1]?.preferences).toEqual(ON_THE_DEVICE);

    await act(async () => {
      sent[1]?.land();
      await Promise.resolve();
    });

    // The screen and the account now say the same thing, and the store stops
    // rather than writing on.
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(account.write).toHaveBeenCalledTimes(2);
  });
});

describe('the gardener changing two rows inside one round trip', () => {
  it('sends one write at a time, in the order the two presses were made', async () => {
    // The other shape of an overlapping write, and the one the first press
    // cannot reach: two different rows, so each press used to start a write
    // while the one before it was still in the air. Two requests in the air can
    // be applied in either order, so the account settled on whichever the server
    // took last rather than on the answer the gardener chose last, and every
    // landing after the first was disarmed by a later press.
    //
    // `account-writes.ts` is what closes it. A press made while a write is out
    // is not sent, and the write effect offers again the moment the one in the
    // air records what the account holds, so both answers reach the account and
    // they reach it in the order they were given.
    const sent: { preferences: UnitPreferences; land: () => void }[] = [];
    account.write.mockImplementation(
      (preferences) =>
        new Promise<UnitWriteOutcome>((resolve) => {
          sent.push({
            preferences,
            land: () => {
              resolve(STORED);
            },
          });
        }),
    );

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]?.preferences).toEqual(PRESSED);

    // The second press, on the other row, before the first write has landed.
    // What it settles on is neither the copy nor the first press, so a copy left
    // holding either one is visible. Nothing goes out for it yet: one write is
    // in the air, and this is the assertion the boundary exists for.
    await fireEvent.press(screen.getByTestId(TO_IMPERIAL));
    await act(async () => {
      await Promise.resolve();
    });
    expect(sent).toHaveLength(1);
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');

    // The first write lands, which records what the account holds, and that
    // recording is what lets the second answer through.
    await act(async () => {
      sent[0]?.land();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    expect(sent[1]?.preferences).toEqual(ANSWERED_ELSEWHERE);

    // And the rest of the chain lands, each landing free to start one more
    // write. The bound turns a store that never converges into a failed
    // assertion rather than a run that hangs.
    for (let landed = 1; landed < sent.length && landed < WRITES_BEFORE_GIVING_UP; landed += 1) {
      const write = sent[landed];
      await act(async () => {
        write?.land();
        await Promise.resolve();
      });
    }

    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    // The account was given both answers, in the order the gardener gave them,
    // and it ends on the one they settled on. The copy on the device is that
    // same answer rather than the value this handset opened on.
    expect(sent).toHaveLength(2);
    expect(sent.map((write) => write.preferences)).toEqual([PRESSED, ANSWERED_ELSEWHERE]);
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenLastCalledWith(
        UNIT_PREFERENCES_KEY,
        JSON.stringify(ANSWERED_ELSEWHERE),
      );
    });
  });

  it('says a refused write did not land, rather than losing it behind a later press', async () => {
    // The same two presses with the first write refused. Before the boundary the
    // second press started a write of its own, whose effect disarmed the first
    // write's handlers, so the refusal was swallowed whole and the gardener was
    // left reading an answer nothing had stored.
    //
    // With one write in the air the refusal is the only account write there is,
    // so it is the one that speaks. What the rows read is what the gardener
    // pressed last, because the press is kept and still owed rather than put
    // back, and it is what the next attempt carries.
    const sent: { preferences: UnitPreferences; refuse: () => void }[] = [];
    account.write.mockImplementation(
      (preferences) =>
        new Promise<UnitWriteOutcome>((resolve) => {
          sent.push({
            preferences,
            refuse: () => {
              resolve(REFUSED);
            },
          });
        }),
    );

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });

    await fireEvent.press(screen.getByTestId(TO_IMPERIAL));
    await act(async () => {
      await Promise.resolve();
    });
    // The screen is showing what the gardener pressed, and the account holds
    // neither half of it.
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(sent).toHaveLength(1);

    await act(async () => {
      sent[0]?.refuse();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    // What the gardener settled on, which is the second press folded over the
    // first, and it is still owed to the account.
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    // One attempt per answer, so the refusal starts nothing of its own and the
    // copy of the account's answer is untouched.
    expect(account.write).toHaveBeenCalledTimes(1);
    expect(storage.setItem).not.toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, expect.anything());
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(
        UNIT_PRESS_KEY,
        JSON.stringify(ANSWERED_ELSEWHERE),
      );
    });
  });
});

describe('the retired launch probe', () => {
  it('opens on one account call, which is the read', async () => {
    // `accountCarriesUnits` ran ahead of this read on every mount, asking
    // whether the schema carried `set_unit_preferences` at all by calling it
    // with a null half. It cost a round trip before anything could be drawn and
    // wrote one `P0001` into the project's logs each launch. `pnpm db:drift` on
    // 29 August 2026 reports both hosted projects level at 45 migrations, so
    // both hold 0035 and the question has one answer.
    account.read.mockResolvedValue(ANSWERED_ELSEWHERE);

    await open('imperial');

    await waitFor(() => {
      expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    });
    expect(account.read).toHaveBeenCalledTimes(1);
  });

  it('reads the row the probe used to hold it back from', async () => {
    // The probe read no row at all where it answered no, because on a project
    // without 0035 both columns still carry `0002`'s `metric` and `0009`'s
    // `celsius` as NOT NULL defaults. Both projects have 0035 now, which drops
    // both defaults, so metric and Celsius in that row is a gardener's own
    // answer and is drawn as one.
    account.read.mockResolvedValue(PRESSED);

    // Opened on what the account answered rather than on the device copy, which
    // is the whole of the change: the row is read, so it is what the rows draw.
    await open('metric');

    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(account.read).toHaveBeenCalled();
  });

  it('says a write path that is missing out loud, rather than settling onto the device', async () => {
    // What a project without 0035 would now do. The write comes back
    // `PGRST202`, which `unitWriteOutcomeFrom` reads as the account's own
    // judgement, so the card is drawn and the press stays owed rather than being
    // written off in silence. `set_time_budget` one row up the same screen has
    // always behaved this way, and about thirty-five other functions such a
    // project would be missing have never had a path around them either.
    account.write.mockResolvedValue(REFUSED);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    expect(account.write).toHaveBeenCalledWith(PRESSED);
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(UNIT_PRESS_KEY, JSON.stringify(PRESSED));
    });
    expect(storage.setItem).not.toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, expect.anything());
  });
});

/**
 * A phone whose own storage will not answer, which is the state that used to
 * have no end.
 *
 * **`app.tsx` draws a bare canvas while `units.ready` is false**, and until 13
 * September 2026 both device reads awaited `AsyncStorage.getItem` bare under one
 * `Promise.all` inside a `void` async call with no `catch`. So a handset whose
 * storage refused a read never called `setOpened`, never retried, and stood on a
 * screen with nothing on it, no timer behind it and nothing to press, for the
 * life of the mount. That is worse than the failure screen the captain met on
 * the same canvas, because that one at least said something; see `way-out.ts`.
 *
 * The account is refused here too, so nothing lands behind the device read to
 * cover for it and what the rows draw is the store's own answer to the refusal.
 * A store that never settles shows up as the `waitFor` below running out rather
 * than as a quick assertion failure, which is a bounded failure rather than a
 * file that hangs.
 */
describe('a phone whose own storage will not answer', () => {
  beforeEach(() => {
    storage.getItem.mockRejectedValue(new Error('the device would not answer'));
    account.read.mockRejectedValue(new Error('no signal'));
  });

  it('settles, rather than standing on a canvas with nothing on it for ever', async () => {
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId(READY)).toHaveTextContent('yes');
    });
  });

  it('settles on the region default, and writes nothing anywhere', async () => {
    // Nothing is invented out of a refusal and nothing is sent on the strength
    // of one: a handset that could not read its own copy holds nothing to
    // believe, which is what an empty key already means here, and an account
    // that has not answered is owed nothing. The press key is not cleared
    // either, so a press kept from an earlier launch is read again the next
    // launch the device answers in.
    const region = deviceUnitPreferences();

    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId(READY)).toHaveTextContent('yes');
    });

    expect(screen.getByTestId(LENGTH)).toHaveTextContent(region.length);
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent(region.temperature);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(account.write).not.toHaveBeenCalled();
  });
});
