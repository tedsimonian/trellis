import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { writeStoredJson } from './stored-json';

type StoredOnPhone<TStored> = readonly [
  value: TStored,
  change: (update: (stored: TStored) => TStored) => void,
  loaded: boolean,
];

/**
 * Keeps a value on the phone and in React state. The value reads as `empty` until the phone's copy
 * is read; a change made before then is merged into that copy once it lands, and nothing is
 * written until it has. `change` keeps its identity across renders.
 */
export function useStoredOnPhone<TStored>(
  key: string,
  readFrom: (raw: string | null) => TStored,
  empty: TStored,
  merged: (read: TStored, current: TStored) => TStored,
): StoredOnPhone<TStored> {
  const [value, setValue] = useState<TStored | null>(null);
  const [loaded, setLoaded] = useState(false);
  const stored = useRef<TStored | null>(null);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(key).then((raw) => {
      if (!alive) return;
      const read = readFrom(raw);
      stored.current = read;
      setLoaded(true);
      setValue((current) => (current === null ? read : merged(read, current)));
    });
    return () => {
      alive = false;
    };
  }, [key, readFrom, merged]);

  useEffect(() => {
    if (value === null || stored.current === null || value === stored.current) return;
    stored.current = value;
    void writeStoredJson(key, value);
  }, [key, value]);

  const change = useCallback(
    (update: (stored: TStored) => TStored) => {
      setValue((current) => update(current ?? empty));
    },
    [empty],
  );

  return [value ?? empty, change, loaded];
}
