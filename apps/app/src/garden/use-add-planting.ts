import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace, UnitPreferences, WeeklyTimeBudget } from '@trellis/domain';
import { useState } from 'react';

import { dayStartOf, deviceDateOf } from '../day/calendar';
import { refusesPick } from '../entitlement/caps';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { togglePick, withPick, type AspectAnswer } from '../onboarding/answers';
import { COULD_NOT_FINISH } from '../onboarding/copy';
import { forecastFor } from '../onboarding/season-for';
import type { Shortlist } from '../onboarding/shortlist';
import type { Phase } from '../onboarding/use-onboarding';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';
import { bearingFor, plantingsFor, shortlistForSpace } from './add-planting';

/**
 * The flow that puts one plant in a space the gardener already has.
 *
 * The edge, in the shape every other boundary in this app keeps: the rules are
 * `garden/add-planting.ts`, which is pure, and the two things that reach outside
 * the app are here. There are two rather than four, because seven of the eight
 * questions adding a space asks are already answered by the space itself: no
 * location is read and no town is looked up, so what is left is a forecast and
 * the store.
 *
 * One question means one state and no cursor. `scenario-add-planting.html` says
 * so as a rule rather than as a simplification: "One question makes no promise
 * to keep, and a bar reading 1 of 1 is a progress bar that has never not been
 * full." So there is no reducer, no step table and no way back through the flow;
 * the way out is the app bar the screen is pushed under.
 */

/** Everything the screen reads, and every handler it calls. */
export interface AddPlantingHandle {
  /** The narrowing, computed for this bed on this day. */
  readonly shortlist: Shortlist;
  /** What the gardener has ticked, in the order they ticked it. */
  readonly picks: readonly string[];
  /** Whether the escape route behind the shortlist is open. */
  readonly plantsOpen: boolean;
  /** What the flow is doing, which is what the control at its foot draws. */
  readonly phase: Phase;
  /** Which way this space faces, which the line under the title names. */
  readonly aspect: AspectAnswer;
  /** The day the phone thinks it is, as its own calendar states it. */
  readonly today: string;
  /** Ticks or unticks one crop, unless the plan has no room for another. */
  readonly toggle: (slug: string) => void;
  /** Says yes to a crop that will struggle, unless the plan has no room. */
  readonly growAnyway: (slug: string) => void;
  /** Opens or closes the screen behind the escape route. */
  readonly openPlants: (open: boolean) => void;
  /** Writes the plants and rebuilds the plan around them. */
  readonly finish: () => void;
}

/** What the flow is opened with. */
export interface AddPlantingOptions {
  /** The space the plants are going into. */
  readonly space: GardenSpace;
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** The band the gardener said their week holds, which sets the list's length. */
  readonly timeBudget: WeeklyTimeBudget;
  /** The gardener's own units, which every figure in a reason is written in. */
  readonly units: UnitPreferences;
  /** How many more plantings the plan holds, or null where it sets no ceiling. */
  readonly roomLeft: number | null;
  /** What landing back on the space does. */
  readonly onFinished: () => void;
}

/** Every curated crop, which is what the narrowing is computed from. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * The flow.
 *
 * @param options - The space, its cell, the week, the units, the room and the way out.
 * @returns Everything the screen reads and every handler it calls.
 */
export function useAddPlanting(options: AddPlantingOptions): AddPlantingHandle {
  const { space, climate, timeBudget, units, roomLeft, onFinished } = options;
  const [picks, setPicks] = useState<readonly string[]>([]);
  const [plantsOpen, setPlantsOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'asking' });
  const clock = useClock();
  const store = useSeasonStore();
  const today = deviceDateOf(clock);
  const shortlist = shortlistForSpace({
    space,
    catalogue: CATALOGUE,
    climate,
    timeBudget,
    units,
    today: dayStartOf(today),
  });

  /**
   * Writes the plants to the device and rebuilds the plan around them.
   *
   * A fresh forecast rather than the one the season already holds, for the
   * reason adding a space fetches one: a plan rebuilt from today has to be
   * rebuilt against the weather from today. The store is what rebuilds, so it
   * reads whatever season React is actually holding rather than the one this
   * render was drawn with.
   *
   * A crop no container in this space could hold is dropped by `plantingsFor`,
   * so nothing at all to plant is the one failure this screen can reach without
   * the network. Both say the same sentence, because both leave the gardener's
   * ticks exactly where they were.
   */
  const plant = async (): Promise<void> => {
    const chosen = plantingsFor(space, picks, shortlist, today);
    if (chosen.plantings.length === 0) {
      setPhase({ kind: 'failed', message: COULD_NOT_FINISH });
      return;
    }
    setPhase({ kind: 'working' });
    try {
      const forecast = await forecastFor(space.location, clock);
      store.addPlanting({ spaceId: space.id, ...chosen, forecast, today });
      onFinished();
    } catch {
      setPhase({ kind: 'failed', message: COULD_NOT_FINISH });
    }
  };

  /** Whichever crops are ticked afterwards, with any stale failure cleared. */
  const ticked = (next: readonly string[]): void => {
    setPicks(next);
    setPhase({ kind: 'asking' });
  };

  return {
    shortlist,
    picks,
    plantsOpen,
    phase,
    aspect: bearingFor(space),
    today,
    toggle: (slug) => {
      if (refusesPick(picks, slug, roomLeft)) return;
      ticked(togglePick(picks, slug));
    },
    growAnyway: (slug) => {
      if (refusesPick(picks, slug, roomLeft)) return;
      ticked(withPick(picks, slug));
      setPlantsOpen(false);
    },
    openPlants: setPlantsOpen,
    finish: () => {
      void plant();
    },
  };
}
