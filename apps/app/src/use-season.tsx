import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Forecast, GardenSpace, Planting, SpacePurpose } from '@trellis/domain';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import {
  seasonFromWire,
  storedSeasonFrom,
  withPlanMovedSaid,
  withPlantingCount,
  withSpacePurpose,
  type Season,
} from './day/season';
import { SEASON_KEY } from './device-keys';
import type { WireSeededSeason } from './generated/seeded-season';
import { reforecastSeason, replannedSeason } from './season/replan';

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
  /**
   * Records how many plants the gardener says one group holds.
   *
   * The group, meaning one planting, is the unit a count is changed on. See
   * `garden/group.ts` for why it is that and not a crop or a plant, and
   * `withPlantingCount` for what the change touches, what it leaves, and why the
   * new count arrives as a function of the old one.
   */
  readonly setCount: (spaceId: string, plantingId: string, next: (count: number) => number) => void;
  /**
   * Adds a space the gardener just described, and rebuilds the plan around it.
   *
   * The whole garden and not the new bed alone. A gardener has one hour a week
   * rather than one hour per space, so the plan is rebuilt from today across
   * every space under the one shared weekly budget, which the captain settled
   * on 12 August 2026. Work already promised can move, and what moved is
   * recorded on the season so the day can say so. See `season/replan.ts`.
   */
  readonly addSpace: (added: AddedSpace) => void;
  /**
   * Adds plants to a space the gardener already has, and rebuilds the plan.
   *
   * The same rebuild adding a space makes, for the same reason: a new planting
   * brings jobs with it and the week those jobs are released against belongs to
   * the gardener rather than to a bed. `scenario-add-planting.html` calls it
   * "one of its five states rather than a sixth", so what the day says is the
   * settled sentence with one word moved. See `season/replan.ts`.
   */
  readonly addPlanting: (added: AddedPlantings) => void;
  /**
   * Takes a fresher forecast and rebuilds the plan on it.
   *
   * The whole garden again, for the same reason adding a space rebuilds the
   * whole garden: one forecast covers the gardener's place and one week is
   * shared across every bed in it. Nothing is said about what moved, because
   * the weather arriving is not something the gardener did; see
   * `reforecastSeason`.
   *
   * Called only when the day turns over and when the app comes back to the
   * gardener's hand, which are the two triggers the captain settled on
   * 14 August 2026. `season/use-forecast-refresh.ts` is the only caller and it
   * is where both of those events reach the app.
   */
  readonly refreshForecast: (refreshed: RefreshedForecast) => void;
  /**
   * Records the day the plan-moved line was first said.
   *
   * The one value behind that line, and it moves one way: never said, then said
   * on this date, and never rewritten. `scenario-add-space.html` states it as
   * "said once, on the first day it is seen, and then never", so a rebuild that
   * has reported itself cannot report itself again and there is nothing to
   * clear. `day/use-plan-moved.ts` is the only caller.
   */
  readonly sayPlanMoved: (today: string) => void;
  /** True when the last write could not be stored. */
  readonly saveFailed: boolean;
}

/** A fresher forecast for a garden that already exists. */
export interface RefreshedForecast {
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

/** Plants the gardener has just chosen for a space they already have. */
export interface AddedPlantings {
  /** Which of their spaces the plants are going into. */
  readonly spaceId: string;
  /** The plantings, one per crop ticked, already resolved to a container. */
  readonly plantings: readonly Planting[];
  /** The curated record behind every crop they name, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
}

/** A space the gardener has just finished describing, and what it needs planning. */
export interface AddedSpace {
  readonly space: GardenSpace;
  /** The curated record behind every crop it plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** A fresh forecast for the garden, reaching forward from today. */
  readonly forecast: Forecast;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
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
    return storedSeasonFrom(JSON.parse(raw));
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

  // Folded the same way. Two presses of the counted field inside one tick are
  // two plants, and building the next season from the one this render was drawn
  // with would keep only the second of them.
  const setCount = (spaceId: string, plantingId: string, next: (count: number) => number): void => {
    setWire((current) =>
      current === null ? current : withPlantingCount(current, spaceId, plantingId, next),
    );
  };

  // Folded in the same way, and for a harder reason than the answer above: the
  // rebuild is a function of the whole season, so building it from the season
  // this render was drawn with would plan against a garden that had already
  // moved on.
  const addSpace = (added: AddedSpace): void => {
    setWire((current) => (current === null ? current : withSpace(current, added)));
  };

  const addPlanting = (added: AddedPlantings): void => {
    setWire((current) => (current === null ? current : withPlantings(current, added)));
  };

  // Folded in the same way, and for the same reason the rebuild above is: the
  // plan is a function of the whole season, and a fetch takes long enough that
  // the gardener can have answered something while it was in the air.
  const refreshForecast = (refreshed: RefreshedForecast): void => {
    setWire((current) => (current === null ? current : withForecast(current, refreshed)));
  };

  // Folded in the same way, though this one is a date rather than a garden: the
  // rebuild it writes against may have arrived in the same tick, and the fold is
  // what puts the two in order. A season whose line has already been said comes
  // back unchanged, so nothing is written twice.
  const sayPlanMoved = (today: string): void => {
    setWire((current) => (current === null ? current : withPlanMovedSaid(current, today)));
  };

  const season = wire === null ? null : seasonFromWire(wire);

  return (
    <SeasonContext.Provider
      value={{
        season,
        reading,
        plant,
        setPurpose,
        setCount,
        addSpace,
        addPlanting,
        refreshForecast,
        sayPlanMoved,
        saveFailed,
      }}
    >
      {children}
    </SeasonContext.Provider>
  );
}

/**
 * The season with one more space in it, replanned from today.
 *
 * @param current - The season as it stands.
 * @param added - The space, its crops, a fresh forecast and today.
 * @returns The season to store.
 */
function withSpace(current: WireSeededSeason, added: AddedSpace): WireSeededSeason {
  return replannedSeason({
    wire: current,
    spaces: [...current.spaces, added.space],
    // The crops the garden already grows, and the ones the new bed brings. A
    // slug both spaces plant resolves to one record either way, because the
    // catalogue is keyed on the slug.
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    added: { noun: 'space', count: 1 },
  });
}

/**
 * The season with new plants standing in one space, and the plan rebuilt.
 *
 * The whole garden again, and not the space that grew. The weekly budget is the
 * gardener's rather than the bed's, so a sowing dropped into a full week has to
 * be able to move work in another bed, which is the same decision adding a space
 * rests on.
 *
 * A space the identifier no longer names leaves the season exactly as it is. It
 * is a race rather than a fault, and rebuilding a plan around plants that reach
 * nothing would be worse than doing nothing at all.
 *
 * @param current - The season as it stands.
 * @param added - The plants, their records, a fresh forecast and today.
 * @returns The season to store.
 */
function withPlantings(current: WireSeededSeason, added: AddedPlantings): WireSeededSeason {
  const spaces = current.spaces.map((space) =>
    space.id === added.spaceId
      ? { ...space, plantings: [...space.plantings, ...added.plantings] }
      : space,
  );
  if (spaces.every((space, at) => space === current.spaces[at])) return current;
  return replannedSeason({
    wire: current,
    spaces,
    crops: new Map([...Object.entries(current.crops), ...added.crops]),
    forecast: added.forecast,
    today: added.today,
    added: { noun: 'plant', count: added.plantings.length },
  });
}

/**
 * The season with a fresher forecast under it, replanned from today.
 *
 * Every space and every crop the season already holds, unchanged: the garden
 * has not moved, only the weather has. The stored forecast's days behind today
 * are kept by `reforecastSeason`, so a diary entry already filed keeps the
 * weather it was filed under.
 *
 * @param current - The season as it stands.
 * @param refreshed - The fresh forecast and today.
 * @returns The season to store.
 */
function withForecast(current: WireSeededSeason, refreshed: RefreshedForecast): WireSeededSeason {
  return reforecastSeason({
    wire: current,
    spaces: current.spaces,
    crops: new Map(Object.entries(current.crops)),
    forecast: refreshed.forecast,
    today: refreshed.today,
  });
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
