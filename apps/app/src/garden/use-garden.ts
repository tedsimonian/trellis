import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReadinessMark, UnitPreferences } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { deviceDateOf } from '../day/calendar';
import { loadSeason } from '../day/season';
import { useClock } from '../use-clock';
import { loadGarden } from './garden';
import { MARKS_KEY, marksFrom, nextMark, withMark, type SupplyMarks } from './marks';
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
  /** Moves one plant's supply mark on to the gardener's other answer. */
  readonly mark: (plantingId: string, current: ReadinessMark) => void;
}

/** The garden and the season, read once for the life of the app. Both are bundled modules. */
const GARDEN = loadGarden();
const SEASON = loadSeason();

/** How many plantings the whole garden holds, which the index states under its heading. */
const PLANTINGS = GARDEN.spaces.reduce((total, space) => total + space.plantings.length, 0);

/**
 * Follows the space the gardener is looking at.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the three ways to change it.
 */
export function useGarden(units: UnitPreferences): GardenHandle {
  const clock = useClock();
  const today = deviceDateOf(clock);

  const [openSpaceId, setOpenSpaceId] = useState<string | null>(null);
  const [atIndex, setAtIndex] = useState(false);
  const [marks, setMarks] = useState<SupplyMarks>({});
  const [ready, setReady] = useState(false);
  // What was on the device when the app opened, so the read is not written
  // straight back. Every value after it is a mark the gardener made.
  const opened = useRef<SupplyMarks | null>(null);

  useEffect(() => {
    let subscribed = true;
    void AsyncStorage.getItem(MARKS_KEY).then((stored) => {
      if (!subscribed) return;
      const read = marksFrom(stored);
      opened.current = read;
      setMarks(read);
      setReady(true);
    });
    return () => {
      subscribed = false;
    };
  }, []);

  useEffect(() => {
    // Before the read lands there is nothing to store, and writing the empty
    // starting value now would erase the marks being read.
    if (!ready || marks === opened.current) return;
    // The mark stays on screen whatever the store does. Nothing is lost when the
    // write fails: the gardener said it, and they can say it again on the next
    // screen they open. There is no error to report and nobody to blame, so the
    // screen says nothing.
    void AsyncStorage.setItem(MARKS_KEY, JSON.stringify(marks)).catch(() => undefined);
  }, [ready, marks]);

  const screen = ready
    ? gardenScreen({
        garden: GARDEN,
        season: SEASON,
        today,
        clock,
        units,
        openSpaceId,
        atIndex,
        marks,
      })
    : null;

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
    // Each mark is folded into whatever React holds rather than into the set the
    // card was drawn from, so marking two plants before either render lands
    // keeps both. The card knows the mark it is moving on from, which is what
    // `current` is; the set it belongs to is React's to supply.
    mark: (plantingId: string, current: ReadinessMark) => {
      setMarks((existing) => withMark(existing, plantingId, nextMark(current)));
    },
  };
}
