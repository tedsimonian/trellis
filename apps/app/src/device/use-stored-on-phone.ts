import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';

import { ignoreFailure } from '../crash/log';

export function useStoredOnPhone<TStored>(
  key: string,
  readFrom: (raw: string | null) => TStored,
  empty: TStored,
  merged: (read: TStored, held: TStored) => TStored,
): readonly [TStored, (change: (stored: TStored) => TStored) => void] {
  const [value, setValue] = useState<TStored | null>(null);
  const stored = useRef<TStored | null>(null);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(key).then((raw) => {
      if (!alive) return;
      const read = readFrom(raw);
      stored.current = read;
      setValue((current) => (current === null ? read : merged(read, current)));
    });
    return () => {
      alive = false;
    };
  }, [key, readFrom, merged]);

  useEffect(() => {
    if (value === null || stored.current === null || value === stored.current) return;
    stored.current = value;
    AsyncStorage.setItem(key, JSON.stringify(value)).catch(ignoreFailure);
  }, [key, value]);

  return [
    value ?? empty,
    (change) => {
      setValue((current) => change(current ?? empty));
    },
  ];
}
