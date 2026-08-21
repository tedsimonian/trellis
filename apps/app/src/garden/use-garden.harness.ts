import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';

import {
  HARNESS_CLOCK,
  HARNESS_CROWDED_GARDEN,
  HARNESS_CROWDED_SEASON,
  HARNESS_GARDEN,
  HARNESS_RESTING_GARDEN,
  HARNESS_RESTING_SEASON,
  HARNESS_SEASON,
  HARNESS_SOWING_GARDEN,
  HARNESS_SOWING_SEASON,
  HARNESS_TODAY,
  HARNESS_WAITING_GARDEN,
  HARNESS_WAITING_SEASON,
  STATUS_KEYS,
  statusGarden,
  statusSeason,
  type StatusFixture,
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

/**
 * Where the harness says which garden to draw.
 *
 * Device storage, because the harness already seeds device storage before it
 * loads a surface and clears it between surfaces. Read once per render rather
 * than kept in state: nothing changes it while the app is running.
 */
export const HARNESS_GARDEN_KEY = 'trellis.harness.garden.v1';

/** The eight-space garden the design system's own garden cards are drawn on. */
const PROTOTYPE_GARDEN = 'prototype';

/** The one space of twelve beds, which is the garden the picture has to re-pack. */
const CROWDED_GARDEN = 'crowded';

/**
 * The one bed holding the one job the surfaces behind a card are reached from.
 *
 * `harness-garden.ts` says why it exists: the task detail view and the diary
 * entry a completion files are both reached by naming the job on the stage, and
 * the seeded season puts a different job there as the calendar moves.
 */
const SOWING_GARDEN = 'sowing';

/**
 * The one bed holding one crop the calendar has not reached yet.
 *
 * The Garden tab's answer to a chip that reads `to plant`: the two dates the
 * engine is waiting on, said under the chip. Nothing in the app's own garden is
 * waiting on a sowing, because the seeded season is a week in August with
 * everything already growing, so this is the only way that sentence can be
 * photographed. See `harness-garden.ts`.
 */
const WAITING_GARDEN = 'waiting';

/**
 * The one bed the rain is about to water, on a day with nothing else on it.
 *
 * The Tasks screen's quiet day, drawing the whole of the reason
 * `scenario-quiet-day.html` calls load-bearing: the rain half and the closing
 * half joined. Nothing in the app's own season can draw it, because the seeded
 * recording is a week of August whose rain never covers what a crop needs, so
 * this is the only way that sentence can be photographed. See
 * `harness-garden.ts`.
 */
const RESTING_GARDEN = 'resting';

/**
 * What a status garden is called, which is the status prefixed.
 *
 * One garden per status rather than one garden of six jobs, because the day
 * draws at most `renderRule.dayMaxCards` cards and a stack would bury whichever
 * status the order put last. `harness-garden.ts` says the rest.
 */
const STATUS_PREFIX = 'status-';

/**
 * A garden whose name is the whole of what the flag says.
 *
 * Exported because `HarnessGarden` is built out of it, and a public union that
 * names a private half is a type a caller cannot write down.
 */
export type PlainGarden =
  | typeof PROTOTYPE_GARDEN
  | typeof CROWDED_GARDEN
  | typeof SOWING_GARDEN
  | typeof WAITING_GARDEN
  | typeof RESTING_GARDEN;

/**
 * Which garden the harness is standing the app on.
 *
 * Exported because both stand-ins resolve it: the Garden tab's and the season
 * store's. `tools/visual-harness/src/surfaces.ts` states the same union on its
 * own side, which is the catalogue rather than the runtime.
 */
export type HarnessGarden = PlainGarden | `status-${StatusFixture}`;

/**
 * The gardens whose name is the whole of what the flag says.
 *
 * A list rather than a chain of comparisons, so a fourth one is a row here and
 * the recognising below stays one decision.
 */
const PLAIN_GARDENS: readonly PlainGarden[] = [
  PROTOTYPE_GARDEN,
  CROWDED_GARDEN,
  SOWING_GARDEN,
  WAITING_GARDEN,
  RESTING_GARDEN,
];

/** What each of them draws, and the season it is drawn against. */
const PLAIN_FIXTURES: Readonly<
  Record<PlainGarden, { readonly garden: Garden; readonly season: Season }>
> = {
  [PROTOTYPE_GARDEN]: { garden: HARNESS_GARDEN, season: HARNESS_SEASON },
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

/** Which status a name asks for, or null where it asks for something else. */
function statusAsked(name: string): StatusFixture | null {
  const status = name.startsWith(STATUS_PREFIX) ? name.slice(STATUS_PREFIX.length) : null;
  return STATUS_KEYS.find((known) => known === status) ?? null;
}

/**
 * Which fixture garden the harness asked for, or null for the app's own.
 *
 * `prototype` is the eight-space garden the design system draws, `crowded` is
 * the one space of twelve beds the re-packing needs, `sowing` is the one bed
 * holding the one job the surfaces behind a card are reached from, `waiting` is
 * the one bed whose crop the calendar has not reached yet, and `resting` is the
 * one bed the rain is about to water; `harness-garden.ts` says what each is for. Anything else is nothing, so a
 * stale mark draws the real garden rather than a garden nobody chose.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered during the
 * first render and an asynchronous read would draw the real garden for a frame
 * first. It exists only on the web, which is the only place the harness runs.
 *
 * @returns The garden asked for, or null.
 */
export function harnessGardenAsked(): HarnessGarden | null {
  try {
    return harnessGardenNamed(globalThis.localStorage.getItem(HARNESS_GARDEN_KEY) ?? '');
  } catch {
    return null;
  }
}

/**
 * Which garden a stored name stands for, or null where it stands for none.
 *
 * Separate from the read above so the reading and the recognising are one thing
 * each. Anything unrecognised is nothing, so a stale mark draws the real garden
 * rather than a garden nobody chose.
 *
 * @param name - What the flag holds.
 * @returns The garden, or null.
 */
function harnessGardenNamed(name: string): HarnessGarden | null {
  const plain = PLAIN_GARDENS.find((known) => known === name);
  if (plain !== undefined) return plain;
  const status = statusAsked(name);
  return status === null ? null : `${STATUS_PREFIX}${status}`;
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
      // garden the design system's own cards are drawn on, and every job on it
      // is still asking; an answer log here would be a state no card states.
      log: [],
      // The real reading, so a photograph of the index is a photograph of what
      // the phone the harness is imitating would actually name.
      trackWidth,
    }),
    plantings,
    open: (spaceId: string) => {
      setOpenSpaceId(spaceId);
      setAtIndex(false);
    },
    openIndex: () => {
      setAtIndex(true);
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
  const fixture = useFixtureGarden(units, asked ?? PROTOTYPE_GARDEN);
  return asked === null ? real : fixture;
}

export type { GardenHandle } from './use-garden.ts';
