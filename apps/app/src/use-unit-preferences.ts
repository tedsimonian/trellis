import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TemperatureUnit, UnitPreferences, UnitSystem } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { UNIT_PREFERENCES_KEY } from './device-keys';
import { readUnitPreferences, writeUnitPreferences } from './unit-preferences-account';
import { deviceUnitPreferences, unitPreferencesFrom } from './unit-preferences';

/**
 * The two settings, and the two ways to change one.
 *
 * Separate setters rather than one that takes a whole object, because the whole
 * point of amendment A6 is that the two are independent: a gardener moving
 * temperature to Celsius must not be able to move length by accident.
 */
export interface UnitPreferencesHandle {
  readonly preferences: UnitPreferences;
  /** True once the device's copy has been read, so a stored choice does not flash. */
  readonly ready: boolean;
  readonly setLength: (value: UnitSystem) => void;
  readonly setTemperature: (value: TemperatureUnit) => void;
  /** True when the last change the gardener made did not reach the account. */
  readonly saveFailed: boolean;
}

/**
 * What the account said, once it has been asked.
 *
 * `NOTHING_SAID` is an account nobody has answered for, which migration 0035
 * made the row able to say and which is the only state a seed may be written
 * over. Null is not the same thing and never becomes it: it is an account that
 * has not answered yet or could not be reached, and writing a seed over that
 * would be the phone overwriting a choice it has not seen.
 */
const NOTHING_SAID = 'nothing said';

/** The account's answer, what it has yet to give, and not having asked. */
type AccountAnswer = UnitPreferences | typeof NOTHING_SAID | null;

/**
 * The device's copy, or the region default where there is nothing to believe.
 *
 * @returns What this handset last saw the account say.
 */
async function readCopy(): Promise<UnitPreferences> {
  return unitPreferencesFrom(await AsyncStorage.getItem(UNIT_PREFERENCES_KEY));
}

/**
 * What the account says, or null where it could not be asked.
 *
 * A refusal is answered rather than raised, because not being able to reach the
 * account is an ordinary state of a phone in a garden and the store's one
 * response to it is to write nothing.
 *
 * @returns The answer, `NOTHING_SAID` where nobody has given one, or null.
 */
async function askAccount(): Promise<AccountAnswer> {
  try {
    return (await readUnitPreferences()) ?? NOTHING_SAID;
  } catch {
    return null;
  }
}

/**
 * The account's answer as something to draw with, or null where there is none.
 *
 * @param said - What the account said.
 * @returns The two settings, or null.
 */
function drawableIn(said: AccountAnswer): UnitPreferences | null {
  return said === null || said === NOTHING_SAID ? null : said;
}

/**
 * Keeps the device's copy in step with what the account now holds.
 *
 * Fire and forget, because the copy is a cache: a failed write costs one launch
 * drawn from the region default before the account answers, and it must not cost
 * the tap. The account is where the answer is, and it already has it by the time
 * this runs.
 *
 * @param preferences - What the account now holds.
 */
function rememberOnDevice(preferences: UnitPreferences): void {
  void AsyncStorage.setItem(UNIT_PREFERENCES_KEY, JSON.stringify(preferences));
}

/** Whether two answers are the same answer. Both halves, because both are stored. */
function sameUnits(left: UnitPreferences, right: UnitPreferences): boolean {
  return left.length === right.length && left.temperature === right.temperature;
}

/**
 * Whether the account is owed this answer.
 *
 * Two things owe it, and they are the seed and a change: an account that has
 * said nothing is owed whatever the phone is showing, because that is the value
 * the gardener has been reading since their first screen and migration 0009
 * asked for it in writing; and an account holding something else is owed the
 * change the gardener just made.
 *
 * @param answer - What the account is known to say.
 * @param held - What the app is showing.
 * @returns True when a write is owed.
 */
function accountIsOwed(answer: AccountAnswer, held: UnitPreferences): boolean {
  if (answer === null) return false;
  return answer === NOTHING_SAID || !sameUnits(answer, held);
}

/**
 * Follows the gardener's two unit settings for as long as the app is mounted.
 *
 * **The account holds the answer and the device holds a copy of it.** It has to
 * be that way round: the server renders every notification and every sentence
 * stored on a task from `profiles.length_unit_system` and
 * `profiles.temperature_unit`, and a push notification is the one surface that
 * cannot be re-rendered on the phone. It is the exception to "store the figures
 * and render on the device", and it is the only setting on the You tab that
 * needs one.
 *
 * The device copy is why the app can draw a garden with no signal, and it is
 * never the answer. It is cleared on sign out with everything else that belongs
 * to a gardener, and the next sign in reads the choice back off the account,
 * which is what makes the choice theirs rather than this handset's.
 *
 * **Nothing is written until the account has been asked.** A read that did not
 * land leaves the copy standing and writes nothing at all, because the phone
 * cannot tell an account that answered something else from one that answered
 * nothing, and seeding over the first would erase a choice.
 *
 * **A failed change puts the answer back and says so**, which is the shape
 * `you/use-reach.ts` already has and the shape this file predicted it would
 * need: losing an account setting silently is a different matter from losing a
 * device one. A failed seed is not that: the gardener pressed nothing, so
 * nothing moves on the screen and nothing is said, and the next launch asks
 * again.
 *
 * Both setters take the previous value from React rather than from the render
 * that drew the row. Two changes in one tick then keep both; building each next
 * value from the render's own snapshot meant the second one overwrote the first.
 *
 * @returns The settings, whether they have been read yet, a setter for each, and
 *   whether the last change reached the account.
 */
export function useUnitPreferences(): UnitPreferencesHandle {
  const [preferences, setPreferences] = useState<UnitPreferences>(deviceUnitPreferences);
  const [ready, setReady] = useState(false);
  const [answer, setAnswer] = useState<AccountAnswer>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  // What the device copy holds. Held so the read is not written straight back:
  // it is the one value already in storage, and every value after it is a
  // change.
  const copied = useRef<UnitPreferences | null>(null);
  // Whether the gardener has answered since the app opened. Their answer
  // outranks the account's arriving late: they pressed the row after reading it,
  // and the write below is already carrying what they pressed upward.
  const answered = useRef(false);

  useEffect(() => {
    // Whether this effect still owns the screen, asked through a call rather
    // than read off a binding: the cleanup below turns it off across an await,
    // and a value the compiler had already narrowed would read as always true.
    const live = { subscribed: true };
    const gone = (): boolean => !live.subscribed;

    // One effect and not two, in this order. The device's copy is drawn first
    // because it is local and the app must not wait on a network to know what
    // scale to write a number in; the account is asked second and its answer
    // replaces the copy. Two effects racing would let a slow local read land
    // after the account's answer and overwrite it, which the write below would
    // then send back up as a change the gardener never made.
    void (async () => {
      const copy = await readCopy();
      if (gone()) return;
      copied.current = copy;
      setPreferences(copy);
      setReady(true);

      const said = await askAccount();
      if (gone()) return;
      setAnswer(said);
      if (answered.current) return;
      const drawable = drawableIn(said);
      if (drawable === null || sameUnits(copy, drawable)) return;
      // The account says something this handset had not seen, which is what a
      // gardener who answered on another phone looks like. It is drawn, and the
      // copy is put in step so the next launch opens on it rather than flashing
      // this one's answer first.
      setPreferences(drawable);
      copied.current = drawable;
      rememberOnDevice(drawable);
    })();

    return () => {
      live.subscribed = false;
    };
  }, []);

  useEffect(() => {
    // Nothing to store before the device copy has been read, and nothing to
    // store while the app sits in the failed state: one gardener action is one
    // attempt, and the way out of that state is answering again.
    if (!ready || saveFailed || !accountIsOwed(answer, preferences)) return;

    // Disarmed by the cleanup below when a later change starts its own write, so
    // an earlier write landing late cannot report on an answer that is no longer
    // the one on screen.
    let current = true;
    // What the account still holds, which is what a failed change goes back to.
    // Null where it holds nothing, and a seed is the only write that happens
    // then, so there is nothing to go back to and nothing was pressed.
    const held = drawableIn(answer);
    writeUnitPreferences(preferences).then(
      () => {
        if (!current) return;
        setAnswer(preferences);
        if (copied.current === null || !sameUnits(copied.current, preferences)) {
          copied.current = preferences;
          rememberOnDevice(preferences);
        }
      },
      () => {
        if (!current || held === null) return;
        // A seed nobody asked for fails quietly and is asked for again next
        // launch. A change the gardener made goes back to what the account
        // still holds, which is `use-reach.ts`'s rule and the design system's:
        // moving the mark and then moving it back would tell them the change
        // happened.
        setPreferences(held);
        setSaveFailed(true);
      },
    );

    return () => {
      current = false;
    };
  }, [ready, saveFailed, answer, preferences]);

  return {
    preferences,
    ready,
    saveFailed,
    setLength: (value) => {
      answered.current = true;
      setPreferences((current) => ({ ...current, length: value }));
      setSaveFailed(false);
    },
    setTemperature: (value) => {
      answered.current = true;
      setPreferences((current) => ({ ...current, temperature: value }));
      setSaveFailed(false);
    },
  };
}
