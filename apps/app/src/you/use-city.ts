import { useEffect, useRef, useState } from 'react';

import type { AccountCity } from './city';
import { readAccountCity, writeAccountCity } from './city-store';

export interface CityHandle {
  readonly stored: AccountCity | null;
  readonly ready: boolean;
  readonly change: (city: AccountCity) => void;
  readonly saveFailed: boolean;
}

export function useCity(): CityHandle {
  const [stored, setStored] = useState<AccountCity | null>(null);
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const held = useRef<AccountCity | null>(null);

  useEffect(() => {
    let subscribed = true;
    void readAccountCity().then((read) => {
      if (!subscribed) return;
      held.current = read;
      setStored(read);
      setReady(true);
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || stored === held.current || stored === null || saveFailed) return;

    let current = true;
    void writeAccountCity(stored).then((written) => {
      if (!current) return;
      if (written) {
        held.current = stored;
        setSaveFailed(false);
        return;
      }
      setStored(held.current);
      setSaveFailed(true);
    });

    return () => {
      current = false;
    };
  }, [ready, stored, saveFailed]);

  return {
    stored,
    ready,
    saveFailed,
    change: (city) => {
      setStored(city);
      setSaveFailed(false);
    },
  };
}
