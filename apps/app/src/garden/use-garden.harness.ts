import type { ReadinessMark, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import { HARNESS_CLOCK, HARNESS_GARDEN, HARNESS_SEASON, HARNESS_TODAY } from './harness-garden';
import { nextMark, withMark, type SupplyMarks } from './marks';
import { gardenScreen } from './screen';
import { useGarden as useRealGarden, type GardenHandle } from './use-garden.ts';

/**
 * The Garden tab's state, standing on a garden the harness can photograph.
 *
 * `metro.config.js` resolves this file in place of `use-garden.ts` when the
 * visual harness asks it to, and never otherwise. See `harness-garden.ts` for
 * why the fixture exists and when it goes away.
 *
 * **It delegates unless it is asked not to.** Off the flag, this is the real
 * hook, so a harness run photographs the app's own garden exactly as a build
 * without this file would draw it. On the flag, the fixture replaces the garden
 * and the clock, and everything else is the real thing: the real `gardenScreen`,
 * the real rows, the real drawing and the real controls.
 *
 * **The clock is still not read here.** The fixture states the day and the
 * instant, and both are handed to `gardenScreen` as arguments, which is the same
 * rule the real hook follows. A harness that read the wall clock would draw a
 * different garden every day and no two runs could be compared.
 *
 * **The import above names its own file, and every stand-in does.** It is the
 * one request in this app that carries an extension, because it is the one
 * request the resolver must not redirect back to the file making it. See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/**
 * Where the harness says which garden to draw.
 *
 * Device storage, because the harness already seeds device storage before it
 * loads a surface and clears it between surfaces. Read once per render rather
 * than kept in state: nothing changes it while the app is running.
 */
export const HARNESS_GARDEN_KEY = 'trellis.harness.garden.v1';

/**
 * Whether the harness asked for the fixture garden.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered during the
 * first render and an asynchronous read would draw the real garden for a frame
 * first. It exists only on the web, which is the only place the harness runs.
 *
 * @returns True where the flag is set.
 */
function fixtureAsked(): boolean {
  try {
    return globalThis.localStorage.getItem(HARNESS_GARDEN_KEY) === 'on';
  } catch {
    return false;
  }
}

/**
 * The Garden tab, drawn on the fixture garden.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the three ways to change it.
 */
function useFixtureGarden(units: UnitPreferences): GardenHandle {
  const [openSpaceId, setOpenSpaceId] = useState<string | null>(null);
  const [atIndex, setAtIndex] = useState(false);
  const [marks, setMarks] = useState<SupplyMarks>({});
  const [counting, setCounting] = useState<string | null>(null);

  const plantings = HARNESS_GARDEN.spaces.reduce(
    (total, space) => total + space.plantings.length,
    0,
  );

  return {
    screen: gardenScreen({
      garden: HARNESS_GARDEN,
      season: HARNESS_SEASON,
      today: HARNESS_TODAY,
      clock: HARNESS_CLOCK,
      units,
      openSpaceId,
      atIndex,
      marks,
    }),
    plantings,
    open: (spaceId: string) => {
      setOpenSpaceId(spaceId);
      setAtIndex(false);
    },
    openIndex: () => {
      setAtIndex(true);
    },
    mark: (plantingId: string, current: ReadinessMark) => {
      setMarks(withMark(marks, plantingId, nextMark(current)));
    },
    counting,
    openCount: (plantingId: string) => {
      setCounting(plantingId);
    },
    closeCount: () => {
      setCounting(null);
    },
    count: () => {
      // The fixture garden is a constant, so a press moves nothing. The counted
      // field is photographed by opening it, and a run never has to see the
      // number move; the same stub the season store's own stand-in carries.
    },
  };
}

/**
 * The Garden tab's state.
 *
 * Both hooks are called on every render, because which one answers is fixed for
 * the life of the page: the flag is device storage the harness wrote before the
 * app loaded, and nothing changes it while the app is running.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns The screen and the three ways to change it.
 */
export function useGarden(units: UnitPreferences): GardenHandle {
  const real = useRealGarden(units);
  const fixture = useFixtureGarden(units);
  return fixtureAsked() ? fixture : real;
}

export type { GardenHandle } from './use-garden.ts';
