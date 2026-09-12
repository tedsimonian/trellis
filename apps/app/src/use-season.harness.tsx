import { loadSeason, type Season } from './day/season';
import { harnessGardenAsked } from './garden/harness-garden-asked';
import { harnessSeasonFor } from './garden/use-garden.harness.ts';
import {
  SeasonProvider as RealProvider,
  useSeason as useRealSeason,
  useSeasonStore as useRealStore,
  type SeasonHandle,
} from './use-season.tsx';

/**
 * The season store, standing on the seeded garden so the harness can photograph
 * the app without walking onboarding first.
 *
 * `metro.config.js` resolves this file in place of `use-season.tsx` when the
 * visual harness asks it to, and never otherwise. It is the same arrangement
 * `use-garden.harness.ts` is in and for the same reason: the surfaces behind the
 * gate exist, and without this the only thing a signed-in run could photograph
 * would be step one of onboarding.
 *
 * **It delegates unless it is asked not to.** Off the flag, this is the real
 * store, so a build without this file draws exactly what a harness run does.
 *
 * **The import above names its own file, and every stand-in does.** It is the
 * one request in this app that carries an extension, because it is the one
 * request the resolver must not redirect back to the file making it. See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/** Where the harness says to skip the gate. Device storage, as the garden's flag is. */
export const HARNESS_SEASON_KEY = 'trellis.harness.season.v1';

/**
 * Whether the harness asked for the seeded season.
 *
 * `localStorage` and not `AsyncStorage`, because this is answered during the
 * first render and an asynchronous read would draw onboarding for a frame first.
 *
 * @returns True where the flag is set.
 */
function seededAsked(): boolean {
  try {
    return globalThis.localStorage.getItem(HARNESS_SEASON_KEY) === 'on';
  } catch {
    return false;
  }
}

/** The seeded season, revived once. */
const SEEDED = loadSeason();

/**
 * Whichever season the flags name, resolved once.
 *
 * A surface that draws eight spaces on the Garden tab and one behind it is a
 * garden disagreeing with itself, and the season sheet is where that shows: the
 * place line under a row is drawn only where a garden holds more than one
 * space, so the seeded season can never photograph it. `harnessSeasonFor` in
 * the garden's own stand-in is the single answer both halves read, which is
 * what stops the two drifting again: until 16 August 2026 this file compared
 * the garden's flag against a value nothing ever wrote, so every fixture
 * surface but the Garden tab itself drew the seeded Minneapolis bed.
 *
 * @returns The fixture's season where one was asked for, and the seeded one otherwise.
 */
function harnessSeason(): Season {
  const which = harnessGardenAsked();
  return which === null ? SEEDED : harnessSeasonFor(which);
}

/** The handle a harness run gets: a season already planted, and nothing to write. */
const HARNESS_HANDLE: SeasonHandle = {
  get season(): Season {
    return harnessSeason();
  },
  reading: false,
  plant: () => {
    // A harness run never finishes onboarding. Nothing to store and nowhere to
    // store it, and a stub that threw would fail a surface rather than skip it.
  },
  setPurpose: () => {
    // The same, for the one answer a space carries that a gardener can change.
    // The screen behind the row is photographed on its own, so a run never has
    // to see the row change.
  },
  setSpaceName: () => {
    // The same, for what the gardener calls a bed. The naming screen is
    // photographed on its own, so a run never has to see a row change.
  },
  setContainerLabel: () => {
    // The same, for what they call the thing the plants are in.
  },
  rest: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  restContainer: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  restWhileAway: () => {
    // Nothing: the harness pins its own clock, so no absence is ever measured.
  },
  sayRestOffered: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  sayStillTending: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  setSun: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  setFitting: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  setContainerSize: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  setContainerCount: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  setContainerFilled: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  addContainer: () => {
    // Nothing: the harness draws a fixture and answers nothing.
  },
  movePlanting: () => {
    // The same. The move screen is photographed by naming it, so a run reaches
    // it without ever moving a plant.
  },
  setCount: () => {
    // The same, for the count on a group. The form that moves it is behind a
    // control on the plant's own screen and the catalogue holds no surface for
    // it, so a run never reaches the commit at all.
  },
  addPlanting: () => {
    // The same again. The one screen of adding a plant is photographed by
    // naming it, so a run reaches it without ever finishing the flow.
  },
  sow: () => {
    // The same again. A harness run answers nothing, so no sowing job is ever
    // completed and no planting ever goes into the ground mid-run.
  },
  stock: () => {
    // The same again, for a job asking the gardener to get something. A run
    // answers nothing, so no supply is ever marked off and no acquisition card
    // leaves a picture part way through a capture.
  },
  setSupplyMark: () => {
    // The same again. The have-or-need mark is photographed in each of its
    // states by the garden a surface names, so a tap must not move one under the
    // shutter.
  },
  observe: () => {
    // The same again, for a question about a plant. A run answers nothing, so
    // nothing is ever said about what a plant looks like and no plant moves on.
  },
  work: () => {
    // The same again, for a job the plant itself was waiting on. A run answers
    // nothing, so no plant is ever planted out and no day of a hardening-off
    // run is ever counted.
  },
  settle: () => {
    // The same again, for a job that only ever happens once. A run answers
    // nothing, so no stake is ever recorded as driven in and no card is retired
    // part way through a capture.
  },
  pick: () => {
    // The same again, for what the gardener said about picking a crop. A run
    // answers nothing, so no crop is ever recorded as finished and the question
    // never leaves a card part way through a capture.
  },
  water: () => {
    // The same again, for a plant that has just been watered. A run answers
    // nothing, so no plant is ever recorded as watered and no watering card
    // disappears part way through a capture.
  },
  shade: () => {
    // The same again, for a bed that has just been shaded. A run answers
    // nothing, so no cloth is ever recorded as up and no cover card disappears
    // part way through a capture.
  },
  grow: () => {
    // Nothing, and this one matters most of the four: a stand-in season is
    // photographed at one fixed moment, so a plant crossing a stage part way
    // through a run would change the picture under the shutter.
  },
  addSpace: () => {
    // The same again. Every screen of adding a space is photographed by naming
    // it, so a run reaches all six without ever finishing the flow.
  },
  refreshForecast: () => {
    // Nothing, and this one is not a photograph at all: the harness has no
    // network, so a run must never wait on a forecast that cannot arrive.
  },
  remove: () => {
    // Nothing. Every removal surface is reached by naming it rather than by
    // pressing the act, so no fixture garden ever gets smaller under a shutter.
  },
  sayPlanMoved: () => {
    // Nothing either. The plan-moved band is photographed by naming the state,
    // in `notice.harness.ts`, so a run never has a rebuild to write down.
  },
  saveFailed: false,
};

/**
 * Holds the seeded season, or the real store.
 *
 * @param props.children - Onboarding, or the tab shell.
 */
export function SeasonProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  if (!seededAsked()) return <RealProvider>{children}</RealProvider>;
  return <>{children}</>;
}

/**
 * The season the app is drawing.
 *
 * @returns The seeded season under the flag, and the real one otherwise.
 */
export function useSeason(): Season {
  // Both branches call a hook, and which branch is taken is fixed for the life
  // of the process: the flag is written before the bundle loads and nothing
  // clears it while it runs. See `use-garden.harness.ts`, which is the same
  // shape for the same reason.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return seededAsked() ? harnessSeason() : useRealSeason();
}

/**
 * The whole handle, for the gate and for onboarding.
 *
 * @returns The handle.
 */
export function useSeasonStore(): SeasonHandle {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return seededAsked() ? HARNESS_HANDLE : useRealStore();
}
