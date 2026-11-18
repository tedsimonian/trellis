import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { accountWrites, type AccountSetting } from '../backend/account-writes';
import { ignoreFailure } from '../model/log';

export interface AccountSettingSource<T> {
  readonly setting: AccountSetting;
  readonly read: () => Promise<T>;
  readonly write: (value: T) => Promise<void>;
  readonly same: (one: T, other: T) => boolean;
  readonly fallback: T;
}

export interface AccountSettingHandle<T> {
  readonly chosen: T;
  readonly saved: T | null;
  readonly ready: boolean;
  readonly saveFailed: boolean;
  readonly change: (apply: (current: T) => T) => void;
  readonly readAgain: () => void;
  readonly keepSaved: (saved: T) => void;
}

type SettingSync<T> = Pick<AccountSettingHandle<T>, 'chosen' | 'saved' | 'ready' | 'saveFailed'>;

type SetSettingSync<T> = Dispatch<SetStateAction<SettingSync<T>>>;

/**
 * Holds what the gardener chose for one account setting beside what the account has saved, and
 * writes each choice that is not the saved one. Until the first read answers, `chosen` is the
 * fallback and `ready` is false; a failed read leaves them so. A refused write puts the saved one
 * back and writes nothing more until the gardener chooses again.
 *
 * @param source - Its functions must keep one identity across renders, or the setting is read
 *   again on each render.
 */
export function useAccountSetting<T>(source: AccountSettingSource<T>): AccountSettingHandle<T> {
  const [sync, setSync] = useState<SettingSync<T>>({
    chosen: source.fallback,
    saved: null,
    ready: false,
    saveFailed: false,
  });
  const [reads, setReads] = useState(0);
  useSavedRead(source.read, reads, setSync);
  useChosenWrite(source, sync, setSync);

  return {
    ...sync,
    change: (apply) => {
      setSync((current) => ({ ...current, chosen: apply(current.chosen), saveFailed: false }));
    },
    readAgain: () => {
      setReads((count) => count + 1);
    },
    keepSaved: (saved) => {
      setSync((current) => ({ ...current, chosen: saved, saved }));
    },
  };
}

function useSavedRead<T>(read: () => Promise<T>, reads: number, setSync: SetSettingSync<T>): void {
  useEffect(() => {
    let subscribed = true;
    read().then((saved) => {
      if (subscribed) setSync((current) => ({ ...current, chosen: saved, saved, ready: true }));
    }, ignoreFailure);
    return () => {
      subscribed = false;
    };
  }, [read, reads, setSync]);
}

function useChosenWrite<T>(
  source: AccountSettingSource<T>,
  sync: SettingSync<T>,
  setSync: SetSettingSync<T>,
): void {
  const writes = useRef(accountWrites<T>(source.setting));
  const { write, same } = source;

  useEffect(() => {
    if (!owesAWrite(sync, same)) return;

    const { chosen, saved } = sync;
    writes.current.offer({
      value: chosen,
      write,
      landed: (landed) => {
        setSync((current) => ({ ...current, saved: landed, saveFailed: false }));
      },
      refused: () => {
        setSync((current) => ({ ...current, chosen: saved ?? current.chosen, saveFailed: true }));
      },
    });
  }, [sync, same, write, setSync]);
}

function owesAWrite<T>(
  { chosen, saved, ready, saveFailed }: SettingSync<T>,
  same: (one: T, other: T) => boolean,
): boolean {
  if (!ready || saveFailed) return false;
  return saved === null || !same(chosen, saved);
}
