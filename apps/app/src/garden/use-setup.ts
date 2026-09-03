import type { ReadinessMark, UnitPreferences } from '@trellis/domain';

import { useSeason, useSeasonStore } from '../use-season';
import { gardenOf, spaceNamed } from './garden';
import { nextMark } from './marks';
import { setupScreen, type SetupScreen } from './setup';

/**
 * Setting one bed up, and the one answer it collects.
 *
 * The list of what every plant in a bed needs to grow in was a block at the foot
 * of the space until 3 September 2026, and the captain's playtest of that day
 * refused it: "instead of showing a huge list of things that they need to do it
 * is messy hard to read and hard to follow". So the space carries one control
 * and this is the screen behind it. That control is drawn only where something
 * is outstanding, and the row on the bed's own settings is there at every count,
 * because it is about the record rather than about work still owed, so this
 * answers for a bed with nothing planted in it as readily as for one that is
 * still waiting on something.
 *
 * It reads no clock and no answer log, which is the whole difference between it
 * and the two hooks beside it: what a plant needs to grow in is a fact about the
 * plant and the container it stands in, so nothing on this screen is about a day
 * and nothing on it goes stale at midnight.
 */

/** What the setup screen is given. */
export interface SetupHandle {
  /**
   * The screen, or null where the garden no longer holds the bed.
   *
   * The same answer `usePlant` gives for the same reason: the screen is a route,
   * so it can be standing when the bed under it goes, and the caller draws what
   * `missing-answer.ts` draws for a space that is not here any more.
   */
  readonly setup: SetupScreen | null;
  /**
   * Moves one plant's have-or-need mark on to the gardener's other answer.
   *
   * The mark is written onto the planting in the gardener's own garden rather
   * than into a store of this screen's own. That is the whole of the change of
   * 20 August 2026: there was a device store keyed on the plant alone, the
   * engine reads a mark per plant and per supply off the planting, and the two
   * never met.
   */
  readonly mark: (plantingId: string, current: ReadinessMark) => void;
}

/**
 * Follows one bed's setup.
 *
 * @param spaceId - The bed, which the route carries.
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the one way to change it.
 */
export function useSetup(spaceId: string, units: UnitPreferences): SetupHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const store = useSeasonStore();
  const space = spaceNamed(garden, spaceId);

  return {
    setup: space === null ? null : setupScreen(space, garden.crops, units),
    // The card knows the mark it is moving on from, which is what `current` is,
    // and the garden it belongs to is the store's. `setSupplyMark` folds it into
    // whatever React holds rather than into the season this render was drawn
    // from, so marking two plants before either render lands keeps both.
    //
    // The container and no other supply, because the container spec card is what
    // this mark is on. A supply the engine reads is marked by answering the job
    // that asks for it; see `season/stocked.ts`.
    mark: (plantingId: string, current: ReadinessMark) => {
      store.setSupplyMark(spaceId, plantingId, 'container', nextMark(current));
    },
  };
}
