import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TemperatureUnit, UnitPreferences, UnitSystem } from '@trellis/domain';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { accountWrites } from '../backend/account-writes';
import { UNIT_PREFERENCES_KEY, UNIT_PRESS_KEY } from '../device/device-keys';
import { ignoreFailure, logFailure } from '../crash/log';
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
  readonly setLength: (value: UnitSystem) => void;
  readonly setTemperature: (value: TemperatureUnit) => void;
  readonly choose: (value: UnitPreferences) => void;
  readonly saveFailed: boolean;
}

const UNITS_NOT_READ = 'the account was not asked what units it holds';

const PRESS_NOT_KEPT = 'a unit press could not be kept on this phone';

const COPY_NOT_READ = 'this phone was not asked what units it holds';

const KEPT_PRESS_NOT_READ = 'this phone was not asked what unit press it kept';

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

const NOTHING_SAID = 'nothing said';

const OUT_OF_REACH = 'out of reach';

type AccountAnswer = UnitPreferences | typeof NOTHING_SAID | typeof OUT_OF_REACH | null;

async function readCopy(): Promise<UnitPreferences> {
  try {
    return unitPreferencesFrom(await AsyncStorage.getItem(UNIT_PREFERENCES_KEY));
  } catch (thrown) {
    logFailure(COPY_NOT_READ, reasonFrom(thrown));
    return unitPreferencesFrom(null);
  }
}

async function readOwedPress(): Promise<UnitPreferences | null> {
  try {
    return owedPressFrom(await AsyncStorage.getItem(UNIT_PRESS_KEY));
  } catch (thrown) {
    logFailure(KEPT_PRESS_NOT_READ, reasonFrom(thrown));
    return null;
  }
}

async function askAccount(): Promise<AccountAnswer> {
  try {
    return (await readUnitPreferences()) ?? NOTHING_SAID;
  } catch (thrown) {
    logFailure(UNITS_NOT_READ, reasonFrom(thrown));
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
    logFailure(PRESS_NOT_KEPT, reasonFrom(thrown));
  });
}

function queueWithout(
  current: { readonly press: UnitPreferences | null },
  held: UnitPreferences,
): { readonly press: UnitPreferences | null } {
  const kept = current.press;
  return { press: kept !== null && sameUnits(kept, held) ? null : kept };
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

// React bails out of a render that ends where it started, so the queue is boxed: a press read at launch and cleared by the account's answer in the same batch begins and ends at null and would reach no effect.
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
function useDeviceUnits(held: UnitPreferences | null): DeviceUnits {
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
  const settled = held;

  useEffect(() => {
    if (settled === null || !hasMoved(copied.current, settled)) return;
    copied.current = settled;
    rememberOnDevice(settled);
  }, [settled]);

  useEffect(() => {
    if (!hasMoved(keptPress.current, owed)) return;
    keptPress.current = owed;
    keepPress(owed);
  }, [queue, owed]);

  return { opened, queue, setQueue };
}

export function useUnitPreferences(): UnitPreferencesHandle {
  const [held, setHeld] = useState<UnitPreferences | null>(null);
  const [answer, setAnswer] = useState<AccountAnswer>(null);
  const reachability = useReachability();
  const clock = useClock();
  const chance = `${reachability}|${clock.getTime()}`;
  const [spentOn, setSpentOn] = useState<string | null>(null);
  const [refusedByAccount, setRefusedByAccount] = useState(false);
  const writes = useRef(accountWrites<UnitPreferences>('units'));

  const { opened, queue, setQueue } = useDeviceUnits(held);
  const owed = queue.press;
  const stood = held ?? opened?.copy ?? defaultForThisRegion();
  const ready = opened !== null;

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
      setHeld(drawable);
      setQueue((current) => queueWithout(current, drawable));
    })();

    return () => {
      live.subscribed = false;
    };
  }, [opened, setQueue]);

  useEffect(() => {
    if (!ready || spentOn === chance) return;
    const toWrite = accountIsOwed(answer, owed, stood);
    if (toWrite === null) return;
    const sayRefused = owed === null ? ignoreFailure : setRefusedByAccount;

    writes.current.offer({
      value: toWrite,
      write: (value) => sendUnits(value, sayRefused),
      landed: (sent) => {
        setAnswer(sent);
        setHeld(sent);
        setQueue((current) => queueWithout(current, sent));
        setRefusedByAccount(false);
        setSpentOn(null);
      },
      refused: () => {
        setSpentOn(chance);
      },
    });
  }, [ready, spentOn, chance, answer, owed, stood, setQueue]);

  const preferences = owed ?? stood;

  const press = (change: Partial<UnitPreferences>): void => {
    setQueue((current) => ({ press: { ...(current.press ?? stood), ...change } }));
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
    choose: (value) => {
      if (!sameUnits(value, preferences)) press(value);
    },
  };
}
