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
 * **The account having nowhere to put the answer.** Migration 0035 is what
 * creates the write path and it is written and unapplied, so every project the
 * app can reach today refuses the write. Both branches of that one condition are
 * held here, and so is the line between them: a schema that says it has no write
 * path makes the device copy the answer, and a network failure that says nothing
 * about the schema does not.
 */

/** How the probe presses both settings at once, and what the assertions read back. */
const BOTH = 'both';
const LENGTH = 'length';
const TEMPERATURE = 'temperature';
const FAILED = 'failed';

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
 * The three calls and nothing else. `unit-preferences-account.ts` is the wiring
 * around a Supabase client, so standing one up here would need a project to talk
 * to. What each of those calls makes of a real reply is proved in
 * `unit-preferences-account.test.ts`, over the shapes the client itself answers
 * with, and the two rules under it in `unit-preferences.test.ts` where they
 * live: which PostgREST answer means the schema has no write path, and which
 * ones are not the server answering at all.
 */
const account = {
  carriesUnits: vi.fn<() => Promise<boolean>>(),
  read: vi.fn<() => Promise<UnitPreferences | null>>(),
  write: vi.fn<(preferences: UnitPreferences) => Promise<void>>(),
};

vi.mock('./unit-preferences-account', () => ({
  accountCarriesUnits: () => account.carriesUnits(),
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
  account.carriesUnits.mockReset();
  account.read.mockReset();
  account.write.mockReset();
  // A project with migration 0035 applied, which is the shape everything below
  // except the two schema tests is about.
  account.carriesUnits.mockResolvedValue(true);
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

  it('says so even where the account had said nothing to go back to', async () => {
    // The seed is written and refused, silently, because nobody pressed
    // anything. Then the gardener presses, that change is refused too, and the
    // absence of a held answer is still true: taking it as "nobody asked for
    // this" left a real change failing with no card and no roll-back, which is
    // the defect this whole slice was filed for one layer down.
    account.read.mockResolvedValue(null);
    account.write.mockRejectedValue(new Error('refused'));

    await open('imperial');
    await waitFor(() => {
      expect(account.write).toHaveBeenCalledWith(ON_THE_DEVICE);
    });
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    // Back to this handset's copy, which is what the rows were showing before
    // the press and the only thing there is to go back to.
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
  });
});

describe('a change made where the account could not be reached', () => {
  it('says so rather than being dropped in silence', async () => {
    // A garden is a place with no signal in it. The read never lands, so there
    // is no answer to compare against, and a press is still unambiguously the
    // gardener's own: it is sent, it fails, and the card says so. Keeping a
    // provisional value on the device instead would put back the split brain
    // this store exists to remove.
    account.read.mockRejectedValue(new Error('no signal'));
    account.write.mockRejectedValue(new Error('no signal'));

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    expect(account.write).toHaveBeenCalledWith(PRESSED);
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
    // The copy is a copy of what the account holds, and the account holds
    // nothing this phone has seen, so nothing is written to the device.
    expect(storage.setItem).not.toHaveBeenCalled();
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
        new Promise<void>((resolve) => {
          sent.push({
            preferences,
            land: () => {
              resolve();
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
        new Promise<void>((resolve) => {
          sent.push({
            preferences,
            land: () => {
              resolve();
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
    // write's handlers, so the refusal was swallowed whole: no card, no
    // roll-back, and the gardener left reading an answer nothing had stored.
    //
    // With one write in the air the refusal is the only account write there is,
    // so it is the one that speaks. The rows go back to what the account really
    // holds rather than to what the screen was showing, which is both settings
    // rather than the one the last press moved.
    const sent: { preferences: UnitPreferences; refuse: () => void }[] = [];
    account.write.mockImplementation(
      (preferences) =>
        new Promise<void>((_resolve, reject) => {
          sent.push({
            preferences,
            refuse: () => {
              reject(new Error('refused'));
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
    // Back to what the account holds, which is what this store read at launch
    // and what nothing has moved since. Not to what the screen assumed, which
    // still had the temperature the first press moved.
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
    // One attempt per answer, so the discarded press starts nothing of its own
    // and the copy on the device is untouched.
    expect(account.write).toHaveBeenCalledTimes(1);
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});

describe('an account with nowhere to put the two units', () => {
  it('makes the device the answer, so the rows still work', async () => {
    // Migration 0035 creates `set_unit_preferences` and is written and
    // unapplied, so on every project the app can reach today PostgREST answers
    // that the function is not in the schema. Writing anyway would put a failure
    // card under two rows that worked perfectly well before this file changed.
    account.carriesUnits.mockResolvedValue(false);

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(storage.setItem).toHaveBeenCalledWith(UNIT_PREFERENCES_KEY, JSON.stringify(PRESSED));
    });
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('metric');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('celsius');
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(account.write).not.toHaveBeenCalled();
  });

  it('never draws the row that project still holds over the device copy', async () => {
    // Those columns are still 0002's and 0009's NOT NULL defaults there, so
    // every row reads metric and Celsius. Reading it at all would draw metric
    // over every gardener in the United States and Canada on their first launch,
    // so the row is not read.
    account.carriesUnits.mockResolvedValue(false);
    account.read.mockResolvedValue({ length: 'metric', temperature: 'celsius' });

    await open('imperial');
    await waitFor(() => {
      expect(account.carriesUnits).toHaveBeenCalled();
    });

    expect(account.read).not.toHaveBeenCalled();
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('is not what a network failure means, so that one still says so', async () => {
    // The question could not be put at all, which says nothing about the schema.
    // Holding a provisional value on that would be the split brain this store
    // exists to remove, so the press is sent and the card says it did not land.
    account.carriesUnits.mockRejectedValue(new Error('no signal'));
    account.write.mockRejectedValue(new Error('no signal'));

    await open('imperial');
    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    expect(account.write).toHaveBeenCalledWith(PRESSED);
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('is not what a question the server never answered means either', async () => {
    // The two are one launch apart on a flaky link, and the second is the one
    // that used to convert the gardener: the asking call was dropped, the read
    // that followed it landed, and what it answered was the un-migrated
    // project's own column defaults rather than anybody's choice.
    // `unit-preferences-account.test.ts` holds the edge that now raises here.
    account.carriesUnits.mockRejectedValue(new Error('no signal'));
    account.read.mockResolvedValue({ length: 'metric', temperature: 'celsius' });

    await open('imperial');
    await waitFor(() => {
      expect(account.carriesUnits).toHaveBeenCalled();
    });

    expect(account.read).not.toHaveBeenCalled();
    expect(screen.getByTestId(LENGTH)).toHaveTextContent('imperial');
    expect(screen.getByTestId(TEMPERATURE)).toHaveTextContent('fahrenheit');
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
