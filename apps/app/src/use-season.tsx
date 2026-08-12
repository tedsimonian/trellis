import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SpacePurpose } from '@trellis/domain';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { seasonFromWire, withSpacePurpose, type Season } from './day/season';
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
  /**
   * Records what the gardener said one of their spaces is for.
   *
   * Purpose is read by the crop shortlist and by nothing else, so this moves no
   * task, no planting and no diary entry: a bed that was for food and is now
   * for flowers keeps all three. See `withSpacePurpose`.
   */
  readonly setPurpose: (spaceId: string, purpose: SpacePurpose) => void;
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
 * The wire and not the drawn season, because the wire is the shape written back
 * to the device and the season is derived from it on every render. Reviving is
 * still what proves the value is readable: `seasonFromWire` throws on a shape
 * this version cannot speak, which is the check this function is here to make.
 *
 * @returns The stored season in the shape it was stored in, or null.
 */
async function readStored(): Promise<WireSeededSeason | null> {
  try {
    const raw = await AsyncStorage.getItem(SEASON_KEY);
    if (raw === null) return null;
    const wire = JSON.parse(raw) as WireSeededSeason;
    seasonFromWire(wire);
    return wire;
  } catch {
    return null;
  }
}

/**
 * Holds the gardener's season for everything under it.
 *
 * The wire React holds is the only copy and the drawn season is derived from
 * it, rather than the two being kept side by side: two shapes of one season is
 * how the drawn one and the written one come to disagree.
 *
 * The write follows the settled value rather than being computed beside it,
 * which is the rule `useGarden` and `RecordProvider` are both built on. What
 * the device already had is held in a ref so the read is not written straight
 * back, and every value after that one is something the gardener did. A failed
 * write leaves the season on screen and says so, because a gardener who has
 * just answered eleven questions must not be sent back through them.
 *
 * @param props.children - Onboarding, or the tab shell.
 */
export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [wire, setWire] = useState<WireSeededSeason | null>(null);
  const [reading, setReading] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);
  // What was on the device when the app opened. Everything after it is a season
  // somebody wrote, which is the only thing worth storing again.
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
    if (reading || wire === null || wire === opened.current) return;
    let alive = true;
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

  const plant = (planted: WireSeededSeason): void => {
    setWire(planted);
    setReading(false);
  };

  // Folded into whatever React holds rather than into the season this render was
  // drawn from, so two answers landing in one tick keep both.
  const setPurpose = (spaceId: string, purpose: SpacePurpose): void => {
    setWire((current) =>
      current === null ? current : withSpacePurpose(current, spaceId, purpose),
    );
  };

  const season = wire === null ? null : seasonFromWire(wire);

  return (
    <SeasonContext.Provider value={{ season, reading, plant, setPurpose, saveFailed }}>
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
