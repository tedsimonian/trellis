import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import {
  ALLOTMENT_GARDEN,
  CAROUSEL_GARDEN,
  CROWDED_GARDEN,
  INDEX_GARDEN,
  PLAIN_GARDENS,
  RESTING_GARDEN,
  SOWING_GARDEN,
  WAITING_GARDEN,
  harnessGardenAsked,
  statusAsked,
  type HarnessGarden,
  type PlainGarden,
} from './harness-garden-asked';
import {
  HARNESS_ALLOTMENT_GARDEN,
  HARNESS_ALLOTMENT_SEASON,
  HARNESS_CAROUSEL_GARDEN,
  HARNESS_CAROUSEL_SEASON,
  HARNESS_CLOCK,
  HARNESS_CROWDED_GARDEN,
  HARNESS_CROWDED_SEASON,
  HARNESS_INDEX_GARDEN,
  HARNESS_INDEX_SEASON,
  HARNESS_RESTING_GARDEN,
  HARNESS_RESTING_SEASON,
  HARNESS_SOWING_GARDEN,
  HARNESS_SOWING_SEASON,
  HARNESS_TODAY,
  HARNESS_WAITING_GARDEN,
  HARNESS_WAITING_SEASON,
  statusGarden,
  statusSeason,
} from './harness-garden';
import { useContainerWidth } from '../layout/use-width';
import { gardenScreen } from './screen';
import { useGarden as useRealGarden, type GardenHandle } from './use-garden.ts';
import type { Season } from '../day/season';
import type { Garden } from './garden';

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

/** What each of them draws, and the season it is drawn against. */
const PLAIN_FIXTURES: Readonly<
  Record<PlainGarden, { readonly garden: Garden; readonly season: Season }>
> = {
  [INDEX_GARDEN]: { garden: HARNESS_INDEX_GARDEN, season: HARNESS_INDEX_SEASON },
  [CAROUSEL_GARDEN]: { garden: HARNESS_CAROUSEL_GARDEN, season: HARNESS_CAROUSEL_SEASON },
  [ALLOTMENT_GARDEN]: { garden: HARNESS_ALLOTMENT_GARDEN, season: HARNESS_ALLOTMENT_SEASON },
  [CROWDED_GARDEN]: { garden: HARNESS_CROWDED_GARDEN, season: HARNESS_CROWDED_SEASON },
  [SOWING_GARDEN]: { garden: HARNESS_SOWING_GARDEN, season: HARNESS_SOWING_SEASON },
  [WAITING_GARDEN]: { garden: HARNESS_WAITING_GARDEN, season: HARNESS_WAITING_SEASON },
  [RESTING_GARDEN]: { garden: HARNESS_RESTING_GARDEN, season: HARNESS_RESTING_SEASON },
};

/**
 * The garden and the season one of those names stands for.
 *
 * Stated as a failure rather than a fallback: a name that reached here with no
 * fixture behind it would draw somebody else's garden under this one's name,
 * which is the failure the flag exists to prevent.
 *
 * @param which - The fixture name, which `harnessGardenNamed` has already recognised.
 * @returns Its garden and its season.
 * @throws {Error} When the name is not one of the plain gardens.
 */
function plainFixture(which: HarnessGarden): { readonly garden: Garden; readonly season: Season } {
  const plain = PLAIN_GARDENS.find((known) => known === which);
  if (plain === undefined) throw new Error(`No fixture garden is called ${which}.`);
  return PLAIN_FIXTURES[plain];
}

/**
 * The Garden tab, drawn on one of the fixture gardens.
 *
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @param which - Which fixture garden to stand on.
 * @returns The screen and the three ways to change it.
 */
/**
 * The season a fixture name stands for.
 *
 * It is exported because the season store's own stand-in has to answer with the
 * same one: the Tasks tab, the Diary and the season sheet all read the season
 * rather than the garden, and a fixture that changed the Garden tab alone would
 * be one app drawing two gardens. That is what happened until 16 August 2026,
 * when the store compared this flag against a value nothing ever wrote and
 * every fixture surface but the Garden tab drew the seeded Minneapolis bed.
 *
 * @param which - The fixture name.
 * @returns The season.
 */
export function harnessSeasonFor(which: HarnessGarden): Season {
  const status = statusAsked(which);
  return status === null ? plainFixture(which).season : statusSeason(status);
}

/**
 * The garden a fixture name stands for.
 *
 * @param which - The fixture name.
 * @returns The garden.
 */
function harnessGardenFor(which: HarnessGarden): Garden {
  const status = statusAsked(which);
  return status === null ? plainFixture(which).garden : statusGarden(status);
}

function useFixtureGarden(units: UnitPreferences, which: HarnessGarden): GardenHandle {
  const [openSpaceId, setOpenSpaceId] = useState<string | null>(null);
  const [atIndex, setAtIndex] = useState(false);
  const [counting, setCounting] = useState<string | null>(null);
  const [finding, setFinding] = useState('');

  const trackWidth = useContainerWidth();
  const garden = harnessGardenFor(which);
  const season = harnessSeasonFor(which);
  const plantings = garden.spaces.reduce((total, space) => total + space.plantings.length, 0);

  return {
    screen: gardenScreen({
      garden,
      season,
      today: HARNESS_TODAY,
      clock: HARNESS_CLOCK,
      units,
      openSpaceId,
      atIndex,
      // Nothing is answered on a fixture garden. The harness photographs the
      // gardens the design system's own cards draw, and every job on them is
      // still asking; an answer log here would be a state no card states.
      log: [],
      // The real reading, so a photograph of the index is a photograph of what
      // the phone the harness is imitating would actually name.
      trackWidth,
      // Real, so the field over a large index is the field the app draws. No
      // fixture garden reaches the rung that draws one today.
      finding,
    }),
    plantings,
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
    mark: () => {
      // The fixture garden is a constant and the mark now lives on the planting
      // in it, so a tap moves nothing. Each of the three mark states is
      // photographed by the fixture that already states it, and a run never has
      // to see one change; the same stub `count` below carries.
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
    startAgain: () => {
      // The same stub, for the same reason: a resting bed is photographed by the
      // fixture that states one, and a run never has to see it wake up.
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
  const asked = harnessGardenAsked();
  const real = useRealGarden(units);
  const fixture = useFixtureGarden(units, asked ?? INDEX_GARDEN);
  return asked === null ? real : fixture;
}

export type { GardenHandle } from './use-garden.ts';
