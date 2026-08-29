import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TemperatureUnit, UnitPreferences, UnitSystem } from '@trellis/domain';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { accountWrites } from './account-writes';
import { UNIT_PREFERENCES_KEY, UNIT_PRESS_KEY } from './device-keys';
import { logFailure } from './log';
import {
  accountCarriesUnits,
  readUnitPreferences,
  writeUnitPreferences,
} from './unit-preferences-account';
import {
  deviceUnitPreferences,
  owedPressFrom,
  sameUnits,
  unitPreferencesFrom,
} from './unit-preferences';
import { useClock } from './use-clock';
import { useReachability } from './use-reachability';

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
  /**
   * True while the account itself has refused the press that is still owed.
   *
   * Not "the last change did not reach the account", which is the ordinary
   * state of a phone in a garden and is said to nobody: a press the account
   * never heard is kept and offered again. This is the account answering, which
   * is a fact worth stating once.
   */
  readonly saveFailed: boolean;
}

/** What the log calls an account whose units could not be read at all. */
const UNITS_NOT_READ = 'the account was not asked what units it holds';

/** What the log calls a press this phone could not keep for the account. */
const PRESS_NOT_KEPT = 'a unit press could not be kept on this phone';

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
 * made in that window waits for the read rather than being offered against
 * nothing.
 */
const OUT_OF_REACH = 'out of reach';

/**
 * An account with nowhere to put the two units, which is a project that has not
 * taken migration 0035.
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
 * The press the account has not taken, kept from a launch this phone had no
 * signal in.
 *
 * @returns The press still owed, or null where none is.
 */
async function readOwedPress(): Promise<UnitPreferences | null> {
  return owedPressFrom(await AsyncStorage.getItem(UNIT_PRESS_KEY));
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
 * store's one response to it is to write nothing of its own accord. Only a
 * schema that positively says it has no write path degrades to the device; a
 * network failure and an expired session say nothing about the schema and must
 * not.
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

/**
 * Keeps the press the account has not taken, or clears it once it has.
 *
 * Not fire and forget, unlike the copy above: this is the gardener's own answer
 * rather than a cache of somebody else's, and a phone that could not keep it is
 * a phone that will lose it. There is nothing to draw about that and nothing for
 * the gardener to press, so it goes to the log, which is where every reason this
 * product does not put on a screen goes.
 *
 * @param owed - The press still owed, or null once nothing is.
 */
function keepPress(owed: UnitPreferences | null): void {
  const written =
    owed === null
      ? AsyncStorage.removeItem(UNIT_PRESS_KEY)
      : AsyncStorage.setItem(UNIT_PRESS_KEY, JSON.stringify(owed));
  void written.catch((thrown: unknown) => {
    logFailure(PRESS_NOT_KEPT, reasonFrom(thrown));
  });
}

/**
 * The queue with a press the account is now known to hold taken out of it.
 *
 * The one shape both clearings take: the account's answer arriving at launch and
 * a write landing are the same fact about the same press. A later press that has
 * moved past it is left where it is, which is what corrects one row pressed twice
 * inside one round trip.
 *
 * @param current - The queue as it stands.
 * @param held - What the account is now known to hold.
 * @returns The queue after it.
 */
function queueWithout(
  current: { readonly press: UnitPreferences | null },
  held: UnitPreferences,
): { readonly press: UnitPreferences | null } {
  const kept = current.press;
  return { press: kept !== null && sameUnits(kept, held) ? null : kept };
}

/** The region default, worked out once, because the device's own locale does not move. */
let regionDefault: UnitPreferences | null = null;

/**
 * What a gardener nothing has been said about reads their numbers in.
 *
 * @returns The default for the country this handset reports.
 */
function defaultForThisRegion(): UnitPreferences {
  regionDefault ??= deviceUnitPreferences();
  return regionDefault;
}

/** What a seed does with a refusal, which is nothing: nobody pressed anything. */
function ignoreRefusal(): void {
  // Deliberately empty. See `sendUnits`.
}

/**
 * Sends one answer to the account, and says what became of it.
 *
 * The boundary above this is told only whether a write landed, by design, so
 * this is the one place that holds what the account made of it. A request that
 * stopped in front of the function says nothing about the units, so it says
 * nothing to the gardener either and the press simply stays owed; a refusal is
 * the account answering, and only a press is worth answering for.
 *
 * @param value - What the account should say.
 * @param sayRefused - What to call where the account itself refused it.
 * @throws {Error} When the account did not store it, either way.
 */
async function sendUnits(
  value: UnitPreferences,
  sayRefused: (refused: boolean) => void,
): Promise<void> {
  const outcome = await writeUnitPreferences(value);
  if (outcome.kind === 'stored') return;
  if (outcome.kind === 'refused') sayRefused(true);
  throw new Error(outcome.reason);
}

/**
 * Whether a value the device holds has moved.
 *
 * One comparison for both device keys, over a value either of them may hold as
 * null. Undefined is nobody having looked yet, which is never a change.
 *
 * @param stored - What this phone is believed to hold.
 * @param next - What it should hold.
 * @returns True when the two differ.
 */
function hasMoved(
  stored: UnitPreferences | null | undefined,
  next: UnitPreferences | null,
): boolean {
  if (stored === undefined) return false;
  if (stored === null || next === null) return stored !== next;
  return !sameUnits(stored, next);
}

/**
 * What the account is owed, or null where it is owed nothing.
 *
 * Two different things can be owed and they are told apart by whether the
 * gardener pressed anything. A press is owed wherever the account is a place
 * that could take one, including where it could not be read at all: it is
 * unambiguously the gardener's own answer, and a press offered against an
 * account that turns out to be unreachable simply stays owed. A seed is owed
 * only to an account that has said nothing, because that is the value the
 * gardener has been reading since their first screen and migration 0009 asked
 * for it in writing.
 *
 * An account that has not answered yet is owed nothing at all, because a press
 * made in that window is carried by the read landing rather than lost. Nor is an
 * account with nowhere to put the answer: there is no function to call, and the
 * effect that settles such a press onto the device is what it goes to instead.
 *
 * @param answer - What the account is known to say.
 * @param owed - The press the account has not taken, if there is one.
 * @param shown - What the account is known to hold, or this handset's copy.
 * @returns What to write, or null when nothing is owed.
 */
function accountIsOwed(
  answer: AccountAnswer,
  owed: UnitPreferences | null,
  shown: UnitPreferences,
): UnitPreferences | null {
  if (answer === null || answer === SCHEMA_WITHOUT_UNITS) return null;
  if (owed !== null) return owed;
  return answer === NOTHING_SAID ? shown : null;
}

/**
 * The queue, boxed.
 *
 * Boxed rather than held bare, because a press read at launch and cleared by the
 * account's answer in the same batch begins and ends at null: React bails out of
 * a render that ends where it started, and the effect that owns the device key
 * would then never run to take the press off the phone. A fresh box every time
 * makes each change a change.
 */
interface PressQueue {
  readonly press: UnitPreferences | null;
}

/** A queue with nothing in it, held once so its identity is steady. */
const NOTHING_OWED: PressQueue = { press: null };

/** What this handset opened holding, once it has been asked. */
interface OnThisPhone {
  readonly copy: UnitPreferences;
  readonly press: UnitPreferences | null;
}

/**
 * What the answer standing on this phone is, or null where nothing has said one.
 *
 * The account's own answer, and on a project with no write path the press that
 * is waiting for it, because there the device is the answer and there is nobody
 * to owe a press to. Read by both halves of the store, so the rows and the
 * device copy cannot come to disagree about the same handset.
 *
 * @param held - What the account is known to hold.
 * @param schemaless - Whether the account has nowhere to put the two units.
 * @param queue - The press the account has not taken.
 * @returns The answer standing, or null.
 */
function standingAnswer(
  held: UnitPreferences | null,
  schemaless: boolean,
  queue: PressQueue,
): UnitPreferences | null {
  return held ?? (schemaless ? queue.press : null);
}

/** What this phone remembers, and the queue it keeps for the account. */
interface DeviceUnits {
  /** What this handset opened holding, or null before it has been read. */
  readonly opened: OnThisPhone | null;
  /** The press the account has not taken. */
  readonly queue: PressQueue;
  /** How the half above settles or replaces that press. */
  readonly setQueue: Dispatch<SetStateAction<PressQueue>>;
}

/**
 * What this phone remembers about the units, read once and kept in step.
 *
 * The device half of the store, held apart from the account half above it: two
 * keys, read together at launch and written whenever what they are a record of
 * moves. Neither write decides anything, which is why they are here rather than
 * where the deciding is done.
 *
 * The queue is here too, because this is where it is read from and written to.
 * A press kept from an earlier launch is put back into it by the read itself,
 * so a phone closed at the bottom of the garden opens on the answer its gardener
 * gave and still owes it.
 *
 * The read is what the store opens on, so everything above waits on it, asking
 * the account included. The device is read first because it is local and the app
 * must not wait on a network to know what scale to write a number in; a slow
 * local read landing after the account's answer would overwrite it, and the
 * write above would then send that back up as a change nobody made.
 *
 * @param held - What the account is known to hold.
 * @param schemaless - Whether the account has nowhere to put the two units.
 * @returns What this handset opened holding, the queue, and how to move it.
 */
function useDeviceUnits(held: UnitPreferences | null, schemaless: boolean): DeviceUnits {
  const [opened, setOpened] = useState<OnThisPhone | null>(null);
  const [queue, setQueue] = useState<PressQueue>(NOTHING_OWED);
  // What each key is believed to hold, so the value just read is not written
  // straight back. Undefined is nobody having looked, which is a third state:
  // null on the press means nothing is owed.
  const copied = useRef<UnitPreferences | null | undefined>(undefined);
  const keptPress = useRef<UnitPreferences | null | undefined>(undefined);

  useEffect(() => {
    // Whether this effect still owns the screen, asked through a call rather
    // than read off a binding: the cleanup below turns it off across an await,
    // and a value the compiler had already narrowed would read as always true.
    const live = { subscribed: true };
    const gone = (): boolean => !live.subscribed;

    void (async () => {
      const [copy, press] = await Promise.all([readCopy(), readOwedPress()]);
      if (gone()) return;
      copied.current = copy;
      keptPress.current = press;
      setOpened({ copy, press });
      // A press kept from an earlier launch is still the gardener's own latest
      // answer, so it is drawn and it is still owed. Whether the account has
      // since taken it is settled by the account's answer rather than guessed.
      if (press !== null) setQueue({ press });
    })();

    return () => {
      live.subscribed = false;
    };
  }, []);

  // What is owed to nobody is not kept: on a project with no write path there is
  // no account to send a press to, so the key is emptied under it.
  const owed = schemaless ? null : queue.press;
  const settled = standingAnswer(held, schemaless, queue);

  useEffect(() => {
    // The one owner of the device copy, which is a copy of what the account is
    // known to hold and follows it rather than the screen. Every landed write
    // records its value as the account's answer, so the copy is refreshed by
    // that recording whether or not the write that landed was still the current
    // one; refreshing it in the handler instead left it stale on every landing a
    // later press had disarmed.
    if (settled === null || !hasMoved(copied.current, settled)) return;
    copied.current = settled;
    rememberOnDevice(settled);
  }, [settled]);

  useEffect(() => {
    // The one owner of the kept press. The queue is the dependency rather than
    // the press inside it, because a press read at launch and cleared by the
    // account's answer in the same batch begins and ends at null and React
    // bails out of a render that ends where it started, which would leave the
    // press on the phone for ever.
    if (!hasMoved(keptPress.current, owed)) return;
    keptPress.current = owed;
    keepPress(owed);
  }, [queue, owed]);

  return { opened, queue, setQueue };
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
 * **A press made with no signal is kept and sent when signal returns.** That is
 * the whole of what this store gained on 29 August 2026, and it settles two
 * rules that could not both be kept before it. A press is never dropped in
 * silence, so the app refused rather than pretending; and the account is
 * authoritative, so keeping a provisional value on the device was the split
 * brain the account settings exist to remove. Offline was the one place those
 * two could not both hold, and a queue is what holds both: the press stands on
 * the row because it is the gardener's own latest answer, and it is owed to the
 * account rather than being a second answer beside it. `UNIT_PRESS_KEY` is where
 * it waits, so it survives the app being closed at the bottom of the garden, and
 * it is cleared the moment the account says it has it.
 *
 * **What is drawn is the press where there is one, and the account where there
 * is not.** `preferences` is `owed ?? stood` and nothing else, so there is one
 * value on the screen and no third state to keep in step. Everything under it is
 * derived rather than copied into a state of its own: what the account is known
 * to hold, then what this handset opened with, then the region default. Copying
 * is what would have needed an effect, and no effect here sets state
 * synchronously.
 *
 * **All of that holds only where the account has somewhere to put the answer.**
 * Migration 0035 is what makes that so, and the two hosted projects disagree
 * about it: measured with `pnpm db:drift` on 29 August 2026, development holds
 * it and production is 25 behind. So the store asks the schema once a launch and
 * the answer turns everything: where the write path is missing the device copy
 * is authoritative, nothing is read from the account and nothing is written to
 * it, and a press waiting for an account that can never take it is owed to
 * nobody: it is drawn, it is stored, and the queue is emptied under it instead
 * of waiting for ever. The condition is the schema itself, so a project that
 * takes 0035 puts every branch below it cold on its own, with no value guard to
 * delete and no flag to unset. `accountCarriesUnits` is how it is asked, and why
 * asking writes nothing; it is also the one thing here that does not go cold,
 * and retiring it once production holds 0035 too is
 * `trellis-units-probe-outlives-its-purpose`.
 *
 * **A missing function may be degraded on and a network failure may not.** The
 * first is deterministic, detectable and a statement about the schema; the
 * second is temporary and says nothing about where the answer belongs. That is
 * why a press made while the probe could not be put is queued rather than
 * settled: the app cannot tell an un-migrated project from a migrated one, so it
 * keeps the press and offers it until somebody answers.
 *
 * **No seed is written until the account has been asked.** A read that did not
 * land leaves the copy standing and seeds nothing, because the phone cannot tell
 * an account that answered something else from one that answered nothing, and
 * seeding over the first would erase a choice. A seed is not a press either, so
 * a refused seed says nothing and is queued against nothing: the gardener
 * pressed no row, and the next launch asks again.
 *
 * **Only the account's own refusal is said out loud, and it is said once.** A
 * write that stopped in front of the function says nothing about the units, so
 * it leaves the press owed and the screen exactly as the gardener left it. A
 * refusal is the account answering, so the card goes up and stays up while that
 * press is still owed. Neither one retries on its own: an attempt is spent on
 * the chance it was made on, and a fresh chance is what buys another, which is
 * signal coming back or the app returning to the gardener's hand. It is a chance
 * an attempt was spent on rather than a flag something has to clear, so nothing
 * anywhere resets it.
 *
 * **Every write goes through `account-writes.ts`, and one is in the air at a
 * time.** Two rows pressed in separate ticks each started a write of their own
 * before that boundary, and two requests in the air can be applied in either
 * order, so the account settled on whichever the server took last rather than on
 * the answer the gardener chose last. The boundary refuses an offer while a
 * write is out, and the write effect offers again the moment the one in the air
 * records what the account holds.
 *
 * **What this phone remembers has one owner, and it is `useDeviceUnits` beside
 * this.** Both keys are read there and written there, off whatever the account
 * is known to hold and whatever is owed, so every landed write reaches the copy
 * through the answer it records rather than from the handler that landed.
 * Refreshing the copy in that handler instead left it stale whenever a later
 * press had disarmed the handler.
 *
 * Both setters fold into whatever React holds rather than into the render that
 * drew the row. Two changes in one tick then keep both; building each next value
 * from the render's own snapshot meant the second one overwrote the first.
 *
 * @returns The settings, whether they have been read yet, a setter for each, and
 *   whether the account has refused the press still owed.
 */
export function useUnitPreferences(): UnitPreferencesHandle {
  // What the account is known to hold. Null until something has said, which is
  // the account answering, a write landing, or, on a project with no write path,
  // the gardener pressing a row.
  const [held, setHeld] = useState<UnitPreferences | null>(null);
  const [answer, setAnswer] = useState<AccountAnswer>(null);
  // The two things that buy a spent attempt another one. Both are module-scope
  // watches the app already keeps, so subscribing costs nothing. Signal coming
  // back is the transition the queue exists for, and the app returning to the
  // gardener's hand covers a phone whose last look at the network said yes and
  // was wrong, since the watch only publishes a change.
  const reachability = useReachability();
  const clock = useClock();
  const chance = `${reachability}|${clock.getTime()}`;
  // The chance an attempt was spent on, rather than a flag an effect would have
  // to clear. One answer is one attempt, or a press the account keeps refusing
  // would be a request every render for the rest of the session; a new chance
  // arrives on its own, so nothing has to reset anything.
  const [spentOn, setSpentOn] = useState<string | null>(null);
  // Whether the account itself refused what is owed, which is the one thing here
  // a gardener is told about.
  const [refusedByAccount, setRefusedByAccount] = useState(false);
  // This store's own writer, which is what keeps one write in the air at a time.
  // Held rather than made per render, so the one in the air is the one every
  // later offer is refused by.
  const writes = useRef(accountWrites<UnitPreferences>('units'));

  // On a project the account has no write path on the device is the answer, so
  // a press there is not owed to anybody: it is drawn, it is stored, and the
  // queue is emptied under it. That is what keeps this path exactly what it was
  // before the store learned to keep a press at all.
  const schemaless = answer === SCHEMA_WITHOUT_UNITS;
  const { opened, queue, setQueue } = useDeviceUnits(held, schemaless);
  const owed = schemaless ? null : queue.press;
  // Everything is derived from what has been said rather than copied into a
  // state of its own, because copying is what would need an effect: the answer
  // standing on this phone, then what it opened with, then the region default.
  const stood = standingAnswer(held, schemaless, queue) ?? opened?.copy ?? defaultForThisRegion();
  // Nothing has been read yet until this handset has answered, so nothing is
  // drawn from and nothing is offered to the account before it.
  const ready = opened !== null;

  useEffect(() => {
    // Asked once, and only after the device has answered, which is what the
    // dependency says rather than a comment: the device is local and the app
    // must not wait on a network to know what scale to write a number in, and a
    // slow local read landing after the account's answer would overwrite it.
    if (opened === null) return;
    const live = { subscribed: true };
    const gone = (): boolean => !live.subscribed;

    void (async () => {
      const said = await askAccount();
      if (gone()) return;
      setAnswer(said);
      const drawable = drawableIn(said);
      if (drawable === null) return;
      // The account says something this handset had not seen, which is what a
      // gardener who answered on another phone looks like. It is what the rows
      // read wherever nothing is owed.
      setHeld(drawable);
      // A press the account turns out to already hold is owed to nobody.
      setQueue((current) => queueWithout(current, drawable));
    })();

    return () => {
      live.subscribed = false;
    };
  }, [opened, setQueue]);

  useEffect(() => {
    // Nothing to offer before the device has been read, and nothing to offer
    // while this chance's attempt is spent.
    if (!ready || spentOn === chance) return;
    const toWrite = accountIsOwed(answer, owed, stood);
    if (toWrite === null) return;
    // Whether this is the gardener's own answer or the seed onto an account that
    // has said nothing. Only the first is ever said out loud.
    const sayRefused = owed === null ? ignoreRefusal : setRefusedByAccount;

    // Offered rather than sent, and refused outright where a write is already in
    // the air. The recording below is what lets the next one through, so a chain
    // of presses costs one write per round trip and the account is given each
    // answer in the order the gardener gave it.
    writes.current.offer({
      value: toWrite,
      write: (value) => sendUnits(value, sayRefused),
      landed: (sent) => {
        // The account holds this now, whether or not it is still what the screen
        // shows, and recording it either way is what corrects one row pressed
        // twice inside one round trip: the effect then sees a press still owed
        // and writes the settled answer up.
        setAnswer(sent);
        setHeld(sent);
        // Owed no longer, unless a later press has moved past what just landed.
        setQueue((current) => queueWithout(current, sent));
        setRefusedByAccount(false);
        setSpentOn(null);
      },
      refused: () => {
        // One attempt per chance. What is owed stays owed, and the next chance
        // is what buys the next attempt; the reason is already in the log by
        // now, put there by the boundary.
        setSpentOn(chance);
      },
    });
  }, [ready, spentOn, chance, answer, owed, stood, setQueue]);

  // The press where there is one, and what the account holds where there is not.
  // One value, so no surface can read a press and an answer as two states.
  const preferences = owed ?? stood;

  /**
   * Records a change to one of the two settings.
   *
   * Folded into whatever React holds rather than into the render the row was
   * drawn from, so two changes in one tick keep both. Where nothing is owed yet
   * the fold starts from what the account holds, which is what the row is
   * showing.
   *
   * A press on a project the account has no write path on is settled straight
   * onto the device rather than being queued and taken back out again by the
   * effect above, so that path is exactly what it was before this store learned
   * to keep a press at all. The effect is still what settles a press queued
   * before the schema answered, which is a press made at launch and a press kept
   * from an earlier one.
   *
   * @param change - The half the gardener moved.
   */
  const press = (change: Partial<UnitPreferences>): void => {
    if (schemaless) {
      // Straight onto what this handset holds, and the queue emptied under it,
      // because there is nobody to owe it to.
      setHeld((current) => ({ ...(current ?? preferences), ...change }));
      setQueue(NOTHING_OWED);
    } else {
      setQueue((current) => ({ press: { ...(current.press ?? stood), ...change } }));
    }
    // A new answer buys a new attempt, and takes down anything said about the
    // one it replaces: the rows are the retry this product offers.
    setSpentOn(null);
    setRefusedByAccount(false);
  };

  return {
    preferences,
    ready,
    saveFailed: refusedByAccount,
    setLength: (value) => {
      press({ length: value });
    },
    setTemperature: (value) => {
      press({ temperature: value });
    },
  };
}
