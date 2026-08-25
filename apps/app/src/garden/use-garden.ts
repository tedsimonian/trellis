import type { ReadinessMark, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { deviceDateOf } from '../day/calendar';
import { useContainerWidth } from '../layout/use-width';

import { useRecord } from '../record/provider';
import { useClock } from '../use-clock';
import { useSeason, useSeasonStore } from '../use-season';
import { gardenOf } from './garden';
import { countAfterStep } from './group';
import { nextMark } from './marks';
import { gardenScreen, type GardenScreen } from './screen';

/**
 * The Garden tab's state, and the three things that can change it.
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
  /** Opens one space, from the carousel or from the index. */
  readonly open: (spaceId: string) => void;
  /** Steps back up to the index, where the ladder has one. */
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
   * Moves one plant's have-or-need mark on to the gardener's other answer.
   *
   * The space as well as the plant, because the mark is written onto the
   * planting in the gardener's own garden rather than into a store of this tab's
   * own. That is the whole of the change of 20 August 2026: there was a device
   * store here keyed on the plant alone, the engine reads a mark per plant and
   * per supply off the planting, and the two never met.
   */
  readonly mark: (spaceId: string, plantingId: string, current: ReadinessMark) => void;
  /** The group whose counted field is open, or null while none is. */
  readonly counting: string | null;
  /** Opens the counted field on one group. */
  readonly openCount: (plantingId: string) => void;
  /** Closes it, which changes nothing further. */
  readonly closeCount: () => void;
  /**
   * Moves one group's count by one press of the counted field.
   *
   * The step and not the new total, because the count it is moving from is the
   * season's rather than the sheet's: a second press landing in the same tick
   * would otherwise be worked out from the number the first press was drawn
   * with, and the two presses would count as one.
   */
  readonly count: (spaceId: string, plantingId: string, step: number) => void;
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
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the three ways to change it.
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
  const [counting, setCounting] = useState<string | null>(null);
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
    // The card knows the mark it is moving on from, which is what `current` is,
    // and the garden it belongs to is the store's. `setSupplyMark` folds it into
    // whatever React holds rather than into the season this render was drawn
    // from, so marking two plants before either render lands keeps both.
    //
    // The container and no other supply, because the container spec card is what
    // this mark is on. A supply the engine reads is marked by answering the job
    // that asks for it; see `season/stocked.ts`.
    mark: (spaceId: string, plantingId: string, current: ReadinessMark) => {
      store.setSupplyMark(spaceId, plantingId, 'container', nextMark(current));
    },
    counting,
    openCount: (plantingId: string) => {
      setCounting(plantingId);
    },
    closeCount: () => {
      setCounting(null);
    },
    // The step is handed on rather than a total, so the fold happens where the
    // current count is. Two presses inside one tick are two plants; working the
    // total out here would work both of them out from the number this render was
    // drawn with and keep only the second.
    count: (spaceId: string, plantingId: string, step: number) => {
      store.setCount(spaceId, plantingId, (held) => countAfterStep(held, step));
    },
    // Null is being tended, which is what `withResting` reads it as. The day is
    // still handed over, because the rebuild behind it plans from today.
    startAgain: (spaceId: string) => {
      store.rest(spaceId, null, today);
    },
  };
}
