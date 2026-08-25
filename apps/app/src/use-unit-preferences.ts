import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TemperatureUnit, UnitPreferences, UnitSystem } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { accountWrites } from './account-writes';
import { UNIT_PREFERENCES_KEY } from './device-keys';
import { logFailure } from './log';
import {
  accountCarriesUnits,
  readUnitPreferences,
  writeUnitPreferences,
} from './unit-preferences-account';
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

/** What the log calls an account whose units could not be read at all. */
const UNITS_NOT_READ = 'the account was not asked what units it holds';

/** Whatever was thrown, as one line worth keeping. */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/**
 * An account nobody has answered for, which migration 0035 made the row able to
 * say and which is the only state a seed may be written over.
 */
const NOTHING_SAID = 'nothing said';

/**
 * A read that did not land, which is an ordinary state of a phone in a garden.
 *
 * Held apart from `NOTHING_SAID`, because a phone that could not reach the
 * account cannot tell an account that answered something else from one that
 * answered nothing, and seeding over the first would erase a choice. It is held
 * apart from null too: null is the account not having answered yet, and a press
 * made in that window waits for the read rather than reporting a failure the
 * store has no evidence of.
 */
const OUT_OF_REACH = 'out of reach';

/**
 * An account with nowhere to put the two units, which is every project until
 * migration 0035 lands.
 *
 * This is the one condition the store turns on, and it turns everything: where
 * the schema does not carry the write path the device copy is authoritative,
 * reads come from the device, writes go to the device, and the account is
 * neither read from nor written to. `accountCarriesUnits` asks it once a launch
 * and says why the question can be put without writing anything.
 */
const SCHEMA_WITHOUT_UNITS = 'schema without units';

/** The account's answer, the three ways there is none, and not having asked yet. */
type AccountAnswer =
  UnitPreferences | typeof NOTHING_SAID | typeof OUT_OF_REACH | typeof SCHEMA_WITHOUT_UNITS | null;

/**
 * The device's copy, or the region default where there is nothing to believe.
 *
 * @returns What this handset last saw the account say.
 */
async function readCopy(): Promise<UnitPreferences> {
  return unitPreferencesFrom(await AsyncStorage.getItem(UNIT_PREFERENCES_KEY));
}

/**
 * What the account says, asked in the order the answers depend on each other.
 *
 * Whether the schema carries the units is asked first and the row is not read at
 * all where it does not, because on such a project both columns still hold their
 * own NOT NULL defaults and reading them would draw metric over a gardener who
 * has been reading imperial since their first screen.
 *
 * A refusal of either call is answered rather than raised, because not being
 * able to reach the account is an ordinary state of a phone in a garden and the
 * store's one response to it is to write nothing. Only a schema that positively
 * says it has no write path degrades to the device; a network failure and an
 * expired session say nothing about the schema and must not.
 *
 * @returns The answer, `NOTHING_SAID` where nobody has given one,
 *   `SCHEMA_WITHOUT_UNITS`, or `OUT_OF_REACH`.
 */
async function askAccount(): Promise<AccountAnswer> {
  try {
    if (!(await accountCarriesUnits())) return SCHEMA_WITHOUT_UNITS;
    return (await readUnitPreferences()) ?? NOTHING_SAID;
  } catch (thrown) {
    // The card the gardener reads carries no code, per `component-states.html`,
    // so this is the only place the reason survives at all. Without it nobody,
    // maintainer included, can tell a refused connection from a refused session.
    logFailure(UNITS_NOT_READ, reasonFrom(thrown));
    return OUT_OF_REACH;
  }
}

/**
 * The account's answer as something to draw with, or null where there is none.
 *
 * @param said - What the account said.
 * @returns The two settings, or null.
 */
function drawableIn(said: AccountAnswer): UnitPreferences | null {
  return said === null || typeof said === 'string' ? null : said;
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
 * Three things owe it. An account that has said nothing is owed whatever the
 * phone is showing, because that is the value the gardener has been reading
 * since their first screen and migration 0009 asked for it in writing. An
 * account holding something else is owed the change the gardener just made. And
 * an account that could not be read is owed a press and nothing else: a press is
 * unambiguously the gardener's own answer, so it is attempted and fails loudly,
 * while a seed onto an account nobody could read would be the phone writing over
 * a choice it has not seen.
 *
 * An account that has not answered yet is owed nothing at all, because a press
 * made in that window is carried by the read landing rather than lost. Nor is an
 * account with nowhere to put the answer: there is no function to call, so a
 * write would fail every time and put a failure card under two rows that worked
 * perfectly well before any of this.
 *
 * @param answer - What the account is known to say.
 * @param held - What the app is showing.
 * @param pressed - Whether the gardener has answered since the app opened.
 * @returns True when a write is owed.
 */
function accountIsOwed(answer: AccountAnswer, held: UnitPreferences, pressed: boolean): boolean {
  if (answer === null || answer === SCHEMA_WITHOUT_UNITS) return false;
  if (answer === OUT_OF_REACH) return pressed;
  if (answer === NOTHING_SAID) return true;
  return !sameUnits(answer, held);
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
 * **All of that holds only where the account has somewhere to put the answer.**
 * Migration 0035 is what makes that so and it is written and unapplied, so the
 * store asks the schema once a launch and the answer turns everything: where the
 * write path is missing the device copy is authoritative, nothing is read from
 * the account and nothing is written to it, and the two rows work exactly as
 * they did before this file changed. The condition is the schema itself, so the
 * day 0035 lands every branch below it goes cold on its own, with no value guard
 * to delete and no flag to unset. `accountCarriesUnits` is how it is asked, and
 * why asking writes nothing; it is also the one thing here that does not go
 * cold, because it keeps asking on every launch, and retiring it once 0035 is
 * applied everywhere is `trellis-units-probe-outlives-its-purpose`.
 *
 * **A missing function may be degraded on and a network failure may not.** The
 * first is deterministic, detectable and a statement about the schema; the
 * second is temporary and says nothing about where the answer belongs, so
 * holding a provisional value on it would be exactly the split brain this store
 * exists to remove.
 *
 * **No seed is written until the account has been asked.** A read that did not
 * land leaves the copy standing and seeds nothing, because the phone cannot tell
 * an account that answered something else from one that answered nothing, and
 * seeding over the first would erase a choice.
 *
 * **A press is a different matter, and is never dropped in silence.** It is
 * unambiguously the gardener's own answer, so it is sent whether or not the
 * account could be read, and a send that did not land ends on the failure card
 * with the rows back where the account or this handset's copy still has them.
 * The alternative was a provisional value on the device, which would put back
 * the split brain this store exists to remove.
 *
 * **A failed change puts the answer back and says so**, which is the shape
 * `you/use-reach.ts` already has and the shape this file predicted it would
 * need: losing an account setting silently is a different matter from losing a
 * device one. A failed seed is not that: the gardener pressed nothing, so
 * nothing moves on the screen and nothing is said, and the next launch asks
 * again.
 *
 * **Every write goes through `account-writes.ts`, and one is in the air at a
 * time.** This store already corrected one row pressed twice inside one round
 * trip, by recording a landed write's own value as the account's answer whether
 * or not a later press had superseded it. What it could not correct was two
 * rows pressed in separate ticks, because each press started a write of its own
 * and two requests in the air can be applied in either order: the account then
 * settled on whichever the server took last rather than on the answer the
 * gardener chose last, and a later write could fail while an earlier one landed,
 * which put the rows back past an answer the account really took. The boundary
 * refuses an offer while a write is out, and the write effect above offers again
 * the moment the one in the air records what the account holds. So the ordering
 * is the gardener's own, the roll-back below goes back to what the account
 * really holds rather than to what this store assumed, and the sentence over the
 * two rows can say so; `you/copy.ts` carries that half.
 *
 * **The device copy has one owner, and it follows the account rather than the
 * screen.** One effect writes it, off whatever the account is known to hold, so
 * every landed write reaches it through the answer it records rather than from
 * the handler that landed. Refreshing the copy in that handler instead left it
 * stale whenever a later press had disarmed the handler: each write in a chain
 * of overlapping ones skipped the copy on its way past the disarm, so the
 * account settled correctly and this handset went on holding a value it no
 * longer had until a launch that could reach the account.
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
  // This store's own writer, which is what keeps one write in the air at a time.
  // Held rather than made per render, so the one in the air is the one every
  // later offer is refused by.
  const writes = useRef(accountWrites<UnitPreferences>('units'));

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
      // effect that owns the device copy puts that in step off the answer
      // recorded above, so the next launch opens on it rather than flashing this
      // one's answer first.
      setPreferences(drawable);
    })();

    return () => {
      live.subscribed = false;
    };
  }, []);

  useEffect(() => {
    // Nothing to store before the device copy has been read, and nothing to
    // store while the app sits in the failed state: one gardener action is one
    // attempt, and the way out of that state is answering again.
    if (!ready || saveFailed || !accountIsOwed(answer, preferences, answered.current)) return;

    // What the account still holds, which is what a failed change goes back to.
    // Null where it holds nothing and where it could not be read at all. Read
    // from this render rather than at the moment the write settles, which is
    // exact because only one write can be in the air: nothing else could have
    // moved what the account holds between the offer and its answer.
    const held = drawableIn(answer);
    // Offered rather than sent, and refused outright where a write is already in
    // the air. The recording below is what lets the next one through, so a chain
    // of presses costs one write per round trip and the account is given each
    // answer in the order the gardener gave it.
    //
    // Nothing is disarmed on the way out of this effect. A write that lands has
    // to record its answer even where a later press has moved the screen past
    // it, because that recording is what sends the later press, and a write that
    // was refused is now the only account write in existence and has to be the
    // one that says so.
    writes.current.offer({
      value: preferences,
      write: writeUnitPreferences,
      landed: (sent) => {
        // The account holds this now, whether or not it is still what the screen
        // shows, and recording it either way is what corrects one row pressed
        // twice inside one round trip: the effect then sees the account
        // disagreeing with the screen and writes the settled answer up. Losing it
        // instead left the account holding the value the gardener discarded, and
        // the next launch drew that over them.
        //
        // The device copy follows this recording rather than being written from
        // here, which is the effect below. That was true before the writes were
        // ordered and it stays true: one owner of the copy is one place for it to
        // be wrong.
        setAnswer(sent);
      },
      refused: () => {
        // A seed nobody asked for fails quietly and is asked for again next
        // launch, which is what `answered` tells apart: it says the gardener
        // pressed something, where the absence of a held answer only says the
        // account had not spoken, and that is true of a failed change as well
        // as of a seed. The reason is already in the log by now, put there by
        // the boundary, which is the one place every account setting's refused
        // write is recorded.
        if (!answered.current) return;
        // Back to what the account still holds, or to this handset's copy of it
        // where the account could not be read. Moving the mark and then moving
        // it back would tell the gardener the change happened, which is
        // `use-reach.ts`'s rule and the design system's.
        const goesBackTo = held ?? copied.current;
        if (goesBackTo !== null) setPreferences(goesBackTo);
        setSaveFailed(true);
      },
    });
  }, [ready, saveFailed, answer, preferences]);

  useEffect(() => {
    // The one owner of the device copy, which is a copy of what the account is
    // known to hold and follows it rather than the screen. Every landed write
    // records its value as the account's answer, so the copy is refreshed by
    // that recording whether or not the write that landed was still the current
    // one: a chain of overlapping writes would otherwise leave the copy holding
    // a value the account no longer had.
    //
    // Where the account has nowhere to put the units the copy is the answer
    // rather than a copy of one, so a press is stored and the rows behave
    // exactly as they did before any of this existed. That branch follows the
    // screen for the same reason: there is nothing else that could be the
    // answer. It also catches a press made while the question was still in the
    // air, because that press is on screen by the time this answer lands.
    //
    // An account that has said nothing, one out of reach and one not yet asked
    // are all left alone, because none of them is an answer to copy.
    const settled = answer === SCHEMA_WITHOUT_UNITS ? preferences : drawableIn(answer);
    if (settled === null) return;
    const stored = copied.current;
    if (stored !== null && sameUnits(stored, settled)) return;
    copied.current = settled;
    rememberOnDevice(settled);
  }, [answer, preferences]);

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
