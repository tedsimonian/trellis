import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState } from 'react';

import { seasonFromWire, type Season } from './day/season';
import type { WireSeededSeason } from './generated/seeded-season';

/**
 * The gardener's own season, read from the device once and held for the life of
 * the app.
 *
 * Onboarding is what writes it. Until a gardener has been through onboarding
 * there is nothing here, which is what `app.tsx` gates on: no season means the
 * gardener has not told the product where they live, and every screen behind
 * the tab bar would have nothing true to draw.
 *
 * The seeded season is not the fallback. It is one committed Minneapolis garden
 * and showing it to somebody in Seville would be the product inventing a
 * garden, which is the one thing it must never do. `loadSeason` still exists and
 * has one caller: the visual harness's own stand-in, which photographs the app's
 * surfaces without walking eleven screens first.
 *
 * A season is stored in the wire shape rather than the drawn one, because a
 * `Date` does not survive `JSON.stringify` and back. That is the same shape
 * `tools/season-seed` writes and the same shape Supabase will hand over, so
 * `seasonFromWire` is the only place any of the three becomes a drawn season.
 */

/** Where the gardener's season lives on the device. */
export const SEASON_KEY = 'trellis.season.v1';

/** What every screen behind the tab bar can read, and what onboarding writes. */
export interface SeasonHandle {
  /**
   * The gardener's season, or null.
   *
   * Null means two different things and `reading` tells them apart: before the
   * device has answered nothing is known, and after it has, null means there is
   * no garden yet.
   */
  readonly season: Season | null;
  /** True until device storage has answered. */
  readonly reading: boolean;
  /** Writes the season onboarding just built, and opens the app on it. */
  readonly plant: (season: WireSeededSeason) => void;
  /** True when the last write could not be stored. */
  readonly saveFailed: boolean;
}

const SeasonContext = createContext<SeasonHandle | null>(null);

/**
 * The context itself, for a test that has to stand a screen on a season.
 *
 * Exported because the alternative is a test provider that re-implements the
 * real one, and two providers is how the tested one and the shipped one drift.
 * Nothing in the app reads this; `useSeason` is the door.
 */
export const SeasonContextForTests = SeasonContext;

/**
 * Reads what is stored, or nothing.
 *
 * A malformed value is discarded rather than repaired. It can only come from a
 * hand-edited store or a shape this version no longer speaks, and onboarding is
 * always a safe place to land.
 *
 * @returns The stored season, or null.
 */
async function readStored(): Promise<Season | null> {
  try {
    const raw = await AsyncStorage.getItem(SEASON_KEY);
    if (raw === null) return null;
    return seasonFromWire(JSON.parse(raw) as WireSeededSeason);
  } catch {
    return null;
  }
}

/**
 * Holds the gardener's season for everything under it.
 *
 * The season React holds is the only copy, and the write follows it rather than
 * being computed beside it, which is the same rule `RecordProvider` is built on.
 * A failed write leaves the season on screen and says so, because a gardener who
 * has just answered eleven questions must not be sent back through them.
 *
 * @param props.children - Onboarding, or the tab shell.
 */
export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [season, setSeason] = useState<Season | null>(null);
  const [reading, setReading] = useState(true);
  const [outstanding, setOutstanding] = useState<WireSeededSeason | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    void readStored().then((stored) => {
      if (!alive) return;
      setSeason(stored);
      setReading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (outstanding === null) return;
    let alive = true;
    void AsyncStorage.setItem(SEASON_KEY, JSON.stringify(outstanding))
      .then(() => {
        if (!alive) return;
        setOutstanding(null);
        setSaveFailed(false);
      })
      .catch(() => {
        if (alive) setSaveFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [outstanding]);

  const plant = (wire: WireSeededSeason): void => {
    setSeason(seasonFromWire(wire));
    setOutstanding(wire);
    setReading(false);
  };

  return (
    <SeasonContext.Provider value={{ season, reading, plant, saveFailed }}>
      {children}
    </SeasonContext.Provider>
  );
}

/**
 * The season the app is drawing, for a screen behind the gate.
 *
 * @returns The season.
 * @throws {Error} When called outside the provider, or before there is one,
 *         which is a wiring defect rather than a state a gardener can reach.
 */
export function useSeason(): Season {
  const handle = useContext(SeasonContext);
  if (handle === null) throw new Error('useSeason outside SeasonProvider.');
  if (handle.season === null) throw new Error('useSeason before there is a season.');
  return handle.season;
}

/**
 * The whole handle, for the gate and for onboarding.
 *
 * @returns The handle.
 * @throws {Error} When called outside the provider.
 */
export function useSeasonStore(): SeasonHandle {
  const handle = useContext(SeasonContext);
  if (handle === null) throw new Error('useSeasonStore outside SeasonProvider.');
  return handle;
}
