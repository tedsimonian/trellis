import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import { SEASON_KEY } from '../device/device-keys';
import { storedSeasonFrom } from '../model/stored-season';
import type { WireSeededSeason } from '../model/wire-season';

export interface StoredSeason {
  readonly wire: WireSeededSeason | null;
  readonly setWire: Dispatch<SetStateAction<WireSeededSeason | null>>;
  readonly reading: boolean;
  readonly replaceSeason: (season: WireSeededSeason) => void;
  readonly saveFailed: boolean;
}

/**
 * Reads the season this phone stored, or null for none. A stored season that does not load also
 * reads as none, which the app takes as a phone with no garden, so a change to the stored shape
 * lifts the old shape in `storedSeasonFrom` rather than bumping `SEASON_KEY`.
 */
async function readStored(): Promise<WireSeededSeason | null> {
  try {
    const raw = await AsyncStorage.getItem(SEASON_KEY);
    if (raw === null) return null;
    return storedSeasonFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function useStoredSeason(): StoredSeason {
  const [wire, setWire] = useState<WireSeededSeason | null>(null);
  const [reading, setReading] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);
  const opened = useRef<WireSeededSeason | null>(null);

  useEffect(() => {
    let alive = true;
    void readStored().then((stored) => {
      if (!alive) return;
      opened.current = stored;
      setWire(stored);
      setReading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (reading) return;
    let alive = true;
    if (wire === null) {
      void AsyncStorage.removeItem(SEASON_KEY).catch(() => {
        if (alive) setSaveFailed(true);
      });
      return () => {
        alive = false;
      };
    }
    if (wire === opened.current) return;
    void AsyncStorage.setItem(SEASON_KEY, JSON.stringify(wire))
      .then(() => {
        if (alive) setSaveFailed(false);
      })
      .catch(() => {
        if (alive) setSaveFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [reading, wire]);

  const replaceSeason = (season: WireSeededSeason): void => {
    setWire(season);
    setReading(false);
  };

  return { wire, setWire, reading, replaceSeason, saveFailed };
}
