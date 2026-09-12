import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { deviceDateOf } from '../day/calendar';
import { useContainerWidth } from '../layout/use-width';

import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
import { useSeason, useSeasonStore } from '../use-season';
import { gardenOf } from './garden';
import { gardenScreen, type GardenScreen } from './screen';

/**
 * The Garden tab's state, and the things that can change it.
 *
 * The wall clock is not read here. It is read by the app's one clock, which the
 * Tasks tab and the diary read too, and handed down as an instant. Everything
 * below this point takes that instant as an argument, which is the same rule the
 * day is built on and the reason the ladder can be tested without a device at
 * all.
 *
 * Which space is open is state and not a route. The tab is one destination and
 * stepping into a space is not a new place in the product; a gardener who
 * switches to Tasks and back should find the space they were looking at, and a
 * back stack four spaces deep would be a filing system.
 */

/** What the Garden screen is given. */
export interface GardenHandle {
  /** The screen, or null until device storage has been read. */
  readonly screen: GardenScreen | null;
  /** How many plants there are in the whole garden, which the index states. */
  readonly plantings: number;
  /** Opens one space, from its card on the overview. */
  readonly open: (spaceId: string) => void;
  /** Steps back up to the overview, where the ladder has one. */
  readonly openIndex: () => void;
  /**
   * Types into the field that finds one bed in a large index.
   *
   * It is this tab's own state rather than the season's, for the reason the
   * open space is: what a gardener is looking for right now is not a fact about
   * their garden, and a phone that remembered it would open the tab on a
   * narrowed list nobody asked for.
   */
  readonly find: (typed: string) => void;
  /**
   * Starts planning for a bed the gardener rested.
   *
   * The one control a resting bed carries, and it writes the same field the
   * settings screen's two answers write, because resting is one date on the
   * space row and nothing else. Starting again re-plans from today across every
   * space under the one shared week, which is what `rest` already does.
   */
  readonly startAgain: (spaceId: string) => void;
}

/**
 * Follows the space the gardener is looking at.
 *
 * It holds what the tab is open on and nothing about a plant. A plant's count
 * and a bed's have-or-need marks were both here until 3 September 2026, when the
 * counted field and the list of what each plant needs to grow in each moved to a
 * screen of its own: `use-plant.ts` and `use-setup.ts` are those. `use-setup.ts`
 * still holds the one answer its own screen collects, and `use-plant.ts` holds
 * none since 11 September 2026, when the stepper became the `Add more` form and
 * `use-add-more.ts` took the count with it.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the four ways to change it.
 */
export function useGarden(units: UnitPreferences): GardenHandle {
  const SEASON = useSeason();
  const GARDEN = gardenOf(SEASON);
  const PLANTINGS = GARDEN.spaces.reduce((total, space) => total + space.plantings.length, 0);
  const clock = useClock();
  const today = deviceDateOf(clock);
  // What the index has to say a space holds in. It is read here rather than in
  // the drawing, because how much a row can name is a rule and not a style.
  const trackWidth = useContainerWidth();

  const store = useSeasonStore();
  // The answer log, so a job the gardener has already dealt with stops lighting
  // its bed up. It lives above the tab bar rather than here for the same reason
  // the Tasks screen reads it from there: two copies would disagree the moment a
  // job was marked done on the other tab.
  const log = useRecord().log;
  const [openSpaceId, setOpenSpaceId] = useState<string | null>(null);
  const [atIndex, setAtIndex] = useState(false);
  const [finding, setFinding] = useState('');

  // The answer log has to have landed first. It is the provider's read, and a
  // screen drawn before it lands would draw a garden still asking for work the
  // gardener finished yesterday. The marks need no read of their own any more:
  // they are on the plantings, and the season is already here.
  const screen =
    log === null
      ? null
      : gardenScreen({
          garden: GARDEN,
          season: SEASON,
          today,
          clock,
          units,
          openSpaceId,
          atIndex,
          log,
          trackWidth,
          finding,
        });

  return {
    screen,
    plantings: PLANTINGS,
    open: (spaceId: string) => {
      setOpenSpaceId(spaceId);
      setAtIndex(false);
    },
    openIndex: () => {
      setAtIndex(true);
    },
    find: (typed: string) => {
      setFinding(typed);
    },
    // Null is being tended, which is what `withResting` reads it as. The day is
    // still handed over, because the rebuild behind it plans from today.
    startAgain: (spaceId: string) => {
      store.rest(spaceId, null, today);
    },
  };
}
