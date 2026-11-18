import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TemperatureUnit, UnitPreferences, UnitSystem } from '@trellis/domain';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { accountWrites } from '../backend/account-writes';
import { UNIT_PREFERENCES_KEY, UNIT_PRESS_KEY } from '../device/device-keys';
import { ignoreFailure, logFailure, reasonOf } from '../crash/log';
import { readUnitPreferences, writeUnitPreferences } from './unit-preferences-account';
import {
  deviceUnitPreferences,
  owedPressFrom,
  sameUnits,
  unitPreferencesFrom,
} from './unit-preferences';
import { useClock } from '../device/use-clock';
import { useReachability } from '../device/use-reachability';

export interface UnitPreferencesHandle {
  readonly preferences: UnitPreferences;
  readonly ready: boolean;
  readonly setLength: (system: UnitSystem) => void;
  readonly setTemperature: (unit: TemperatureUnit) => void;
  readonly choose: (chosen: UnitPreferences) => void;
  readonly saveFailed: boolean;
}

const UNITS_NOT_READ = 'the account was not asked what units it holds';

const PRESS_NOT_KEPT = 'a unit press could not be kept on this phone';

const COPY_NOT_READ = 'this phone was not asked what units it holds';

const KEPT_PRESS_NOT_READ = 'this phone was not asked what unit press it kept';

const NOTHING_SAID = 'nothing said';

const OUT_OF_REACH = 'out of reach';

type AccountAnswer = UnitPreferences | typeof NOTHING_SAID | typeof OUT_OF_REACH | null;

async function readCopy(): Promise<UnitPreferences> {
  try {
    return unitPreferencesFrom(await AsyncStorage.getItem(UNIT_PREFERENCES_KEY));
  } catch (thrown) {
    logFailure(COPY_NOT_READ, reasonOf(thrown));
    return unitPreferencesFrom(null);
  }
}

async function readOwedPress(): Promise<UnitPreferences | null> {
  try {
    return owedPressFrom(await AsyncStorage.getItem(UNIT_PRESS_KEY));
  } catch (thrown) {
    logFailure(KEPT_PRESS_NOT_READ, reasonOf(thrown));
    return null;
  }
}

async function askAccount(): Promise<AccountAnswer> {
  try {
    return (await readUnitPreferences()) ?? NOTHING_SAID;
  } catch (thrown) {
    logFailure(UNITS_NOT_READ, reasonOf(thrown));
    return OUT_OF_REACH;
  }
}

function drawableIn(said: AccountAnswer): UnitPreferences | null {
  return said === null || typeof said === 'string' ? null : said;
}

function rememberOnDevice(preferences: UnitPreferences): void {
  void AsyncStorage.setItem(UNIT_PREFERENCES_KEY, JSON.stringify(preferences));
}

function keepPress(owed: UnitPreferences | null): void {
  const written =
    owed === null
      ? AsyncStorage.removeItem(UNIT_PRESS_KEY)
      : AsyncStorage.setItem(UNIT_PRESS_KEY, JSON.stringify(owed));
  void written.catch((thrown: unknown) => {
    logFailure(PRESS_NOT_KEPT, reasonOf(thrown));
  });
}

function queueWithout(
  current: { readonly press: UnitPreferences | null },
  accountUnits: UnitPreferences,
): { readonly press: UnitPreferences | null } {
  const kept = current.press;
  return { press: kept !== null && sameUnits(kept, accountUnits) ? null : kept };
}

let regionDefault: UnitPreferences | null = null;

function defaultForThisRegion(): UnitPreferences {
  regionDefault ??= deviceUnitPreferences();
  return regionDefault;
}

async function sendUnits(
  value: UnitPreferences,
  sayRefused: (refused: boolean) => void,
): Promise<void> {
  const outcome = await writeUnitPreferences(value);
  if (outcome.kind === 'stored') return;
  if (outcome.kind === 'refused') sayRefused(true);
  throw new Error(outcome.reason);
}

function hasMoved(
  stored: UnitPreferences | null | undefined,
  next: UnitPreferences | null,
): boolean {
  if (stored === undefined) return false;
  if (stored === null || next === null) return stored !== next;
  return !sameUnits(stored, next);
}

function accountIsOwed(
  answer: AccountAnswer,
  owed: UnitPreferences | null,
  shown: UnitPreferences,
): UnitPreferences | null {
  if (answer === null) return null;
  if (owed !== null) return owed;
  return answer === NOTHING_SAID ? shown : null;
}

/**
 * Answers where a refused write is told. Only a press the gardener made is shown as not saved; the
 * units written because the account said nothing fail quietly.
 */
function refusalReporter(
  owed: UnitPreferences | null,
  onRefused: (refused: boolean) => void,
): (refused: boolean) => void {
  return owed === null ? ignoreFailure : onRefused;
}

interface PressQueue {
  readonly press: UnitPreferences | null;
}

const NOTHING_OWED: PressQueue = { press: null };

interface OnThisPhone {
  readonly copy: UnitPreferences;
  readonly press: UnitPreferences | null;
}

interface DeviceUnits {
  readonly opened: OnThisPhone | null;
  readonly queue: PressQueue;
  readonly setQueue: Dispatch<SetStateAction<PressQueue>>;
}

/**
 * Holds the units copied to this phone and the press still owed to the account. The press sits in
 * a `PressQueue` box, because React skips a render whose state ends where it started: a press read
 * at launch and cleared by the account's answer in the same batch would otherwise reach no effect.
 */
function useDeviceUnits(accountUnits: UnitPreferences | null): DeviceUnits {
  const [opened, setOpened] = useState<OnThisPhone | null>(null);
  const [queue, setQueue] = useState<PressQueue>(NOTHING_OWED);
  const copied = useRef<UnitPreferences | null | undefined>(undefined);
  const keptPress = useRef<UnitPreferences | null | undefined>(undefined);

  useEffect(() => {
    const live = { subscribed: true };
    const gone = (): boolean => !live.subscribed;

    void (async () => {
      const [copy, press] = await Promise.all([readCopy(), readOwedPress()]);
      if (gone()) return;
      copied.current = copy;
      keptPress.current = press;
      setOpened({ copy, press });
      if (press !== null) setQueue({ press });
    })();

    return () => {
      live.subscribed = false;
    };
  }, []);

  const owed = queue.press;

  useEffect(() => {
    if (accountUnits === null || !hasMoved(copied.current, accountUnits)) return;
    copied.current = accountUnits;
    rememberOnDevice(accountUnits);
  }, [accountUnits]);

  useEffect(() => {
    if (!hasMoved(keptPress.current, owed)) return;
    keptPress.current = owed;
    keepPress(owed);
  }, [queue, owed]);

  return { opened, queue, setQueue };
}

interface LearnedFromAccount {
  readonly setAnswer: Dispatch<SetStateAction<AccountAnswer>>;
  readonly setAccountUnits: Dispatch<SetStateAction<UnitPreferences | null>>;
  readonly setQueue: Dispatch<SetStateAction<PressQueue>>;
}

interface OwedUnits extends LearnedFromAccount {
  readonly ready: boolean;
  readonly answer: AccountAnswer;
  readonly owed: UnitPreferences | null;
  readonly stood: UnitPreferences;
}

interface UnitsWrite {
  readonly refused: boolean;
  readonly startAfresh: () => void;
}

function useAskAccount(opened: OnThisPhone | null, learned: LearnedFromAccount): void {
  const { setAnswer, setAccountUnits, setQueue } = learned;
  useEffect(() => {
    if (opened === null) return;
    const live = { subscribed: true };
    const gone = (): boolean => !live.subscribed;

    void (async () => {
      const said = await askAccount();
      if (gone()) return;
      setAnswer(said);
      const drawable = drawableIn(said);
      if (drawable === null) return;
      setAccountUnits(drawable);
      setQueue((current) => queueWithout(current, drawable));
    })();

    return () => {
      live.subscribed = false;
    };
  }, [opened, setAnswer, setAccountUnits, setQueue]);
}

/**
 * Writes the units the account is owed: a press it has not stored, or the units on show while it
 * has said nothing. After a refused write it waits for the next chance to write, a change in
 * reachability or in the clock.
 */
function useWriteOwedUnits(owedUnits: OwedUnits): UnitsWrite {
  const { ready, answer, owed, stood, setAnswer, setAccountUnits, setQueue } = owedUnits;
  const reachability = useReachability();
  const clock = useClock();
  const chance = `${reachability}|${clock.getTime()}`;
  const [spentOn, setSpentOn] = useState<string | null>(null);
  const [refusedByAccount, setRefusedByAccount] = useState(false);
  const writes = useRef(accountWrites<UnitPreferences>('units'));

  useEffect(() => {
    if (!ready || spentOn === chance) return;
    const toWrite = accountIsOwed(answer, owed, stood);
    if (toWrite === null) return;
    const sayRefused = refusalReporter(owed, setRefusedByAccount);
    writes.current.offer({
      value: toWrite,
      write: (units) => sendUnits(units, sayRefused),
      landed: (sent) => {
        setAnswer(sent);
        setAccountUnits(sent);
        setQueue((current) => queueWithout(current, sent));
        setRefusedByAccount(false);
        setSpentOn(null);
      },
      refused: () => {
        setSpentOn(chance);
      },
    });
  }, [ready, spentOn, chance, answer, owed, stood, setAnswer, setAccountUnits, setQueue]);

  return {
    refused: refusedByAccount,
    startAfresh: () => {
      setSpentOn(null);
      setRefusedByAccount(false);
    },
  };
}

/**
 * Answers the units on show while no press is owed: the account's, then the copy on this phone, then
 * the default for the phone's region.
 */
function standingUnits(
  accountUnits: UnitPreferences | null,
  opened: OnThisPhone | null,
): UnitPreferences {
  return accountUnits ?? opened?.copy ?? defaultForThisRegion();
}

export function useUnitPreferences(): UnitPreferencesHandle {
  const [accountUnits, setAccountUnits] = useState<UnitPreferences | null>(null);
  const [answer, setAnswer] = useState<AccountAnswer>(null);
  const { opened, queue, setQueue } = useDeviceUnits(accountUnits);
  const owed = queue.press;
  const stood = standingUnits(accountUnits, opened);
  const ready = opened !== null;
  const learned: LearnedFromAccount = { setAnswer, setAccountUnits, setQueue };
  useAskAccount(opened, learned);
  const { refused, startAfresh } = useWriteOwedUnits({ ready, answer, owed, stood, ...learned });
  const preferences = owed ?? stood;

  const press = (change: Partial<UnitPreferences>): void => {
    setQueue((current) => ({ press: { ...(current.press ?? stood), ...change } }));
    startAfresh();
  };

  return {
    preferences,
    ready,
    saveFailed: refused,
    setLength: (system) => {
      press({ length: system });
    },
    setTemperature: (unit) => {
      press({ temperature: unit });
    },
    choose: (chosen) => {
      if (!sameUnits(chosen, preferences)) press(chosen);
    },
  };
}
