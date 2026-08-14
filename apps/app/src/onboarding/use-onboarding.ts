import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  GardenSpace,
  Location as GardenLocation,
  Forecast,
  UnitPreferences,
} from '@trellis/domain';
import * as Device from 'expo-location';
import { useReducer } from 'react';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import type { WireSeededSeason } from '../generated/seeded-season';
import { deviceDateOf } from '../day/calendar';
import { refusesPick, type FlowRoom } from '../entitlement/caps';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';
import { NO_ANSWERS, answersAfter, type OnboardingAnswers } from './answers';
import {
  COULD_NOT_FINISH,
  COULD_NOT_LOOK,
  LOCATION_FAILED,
  LOCATION_REFUSED,
  NO_SUCH_PLACE,
} from './copy';
import type { CarriedAnswers } from './carry-over';
import { backFrom, firstCursor, nextAfter, TOWN_CURSOR, type Cursor } from './flow';
import { placeFromDevice, searchPlaces, type DeviceFix } from './geocode';
import { postGarden } from './post-garden';
import { finishGarden, writeGarden } from './publish';
import { climateFor, forecastFor, plannedSeason, type PlannedSeason } from './season-for';
import { isComplete, spaceFrom, type CompletedAnswers } from './space';
import type { FlowKind } from './steps';

/**
 * The whole flow's state, and the four things that talk to the outside world.
 *
 * One reducer, which is `scenario-onboarding.html`'s own React Native note:
 * "the answers in one reducer, so back always works and nothing is written to
 * the server until the last step". The screens read this and draw; they decide
 * nothing and they fetch nothing.
 *
 * Four things here are not pure, and all four are the same kind of thing: the
 * device's own location, a geocoder, the climate archive and the forecast. Each
 * is awaited once, on a press, and its result becomes an answer. Nothing polls
 * and nothing tracks: the promise step one makes is a promise this code keeps,
 * and `getCurrentPositionAsync` is called exactly once, from one place.
 */

/** How many characters of an ISO instant are its calendar date. */
const ISO_DATE_LENGTH = 10;

/** What the flow is doing, which is what a screen draws instead of its question. */
export type Phase =
  | { readonly kind: 'asking' }
  /** Reading a location, looking up a town, or deriving a climate. */
  | { readonly kind: 'working' }
  /** Something outside the app did not answer, said in the gardener's terms. */
  | { readonly kind: 'failed'; readonly message: string };

/** Everything a screen of this flow is drawn from. */
export interface OnboardingState {
  /**
   * Which flow this is.
   *
   * On the state rather than closed over, because the reducer is what steps the
   * cursor and the two flows step differently. A pure function of the state is
   * what keeps `flow.test.ts` able to walk either one without a component.
   */
  readonly kind: FlowKind;
  readonly cursor: Cursor;
  readonly answers: OnboardingAnswers;
  readonly phase: Phase;
  /** The places a typed name matched, where more than one did. */
  readonly matches: readonly GardenLocation[];
  /** What has been typed into the town field. */
  readonly town: string;
  /** Whether the escape route behind the shortlist is open. */
  readonly plantsOpen: boolean;
}

/**
 * Where a flow opens.
 *
 * The second flow opens holding two answers rather than none, which is the
 * whole of what makes it six steps: `garden-plot.html` is explicit that "a
 * gardener who has used this product for a season should never be asked their
 * own postcode again".
 *
 * @param kind - Which flow.
 * @param carried - What the account already answers, or null for a first garden.
 * @returns The state its first screen is drawn from.
 */
export function startFor(kind: FlowKind, carried: CarriedAnswers | null): OnboardingState {
  return {
    kind,
    cursor: firstCursor(kind),
    answers: carried === null ? NO_ANSWERS : { ...NO_ANSWERS, ...carried },
    phase: { kind: 'asking' },
    matches: [],
    town: '',
    plantsOpen: false,
  };
}

type Action =
  | { readonly type: 'back' }
  | { readonly type: 'answer'; readonly patch: Partial<OnboardingAnswers> }
  | { readonly type: 'next' }
  /** Opens the screen that takes a typed town, which is step one's other way on. */
  | { readonly type: 'ask-town' }
  | { readonly type: 'working' }
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'matches'; readonly matches: readonly GardenLocation[] }
  | { readonly type: 'town'; readonly town: string }
  | { readonly type: 'toggle'; readonly slug: string }
  | { readonly type: 'grow'; readonly slug: string }
  | { readonly type: 'plants'; readonly open: boolean };

/** Whichever crops are ticked, with this one added or taken out. */
function togglePick(picks: readonly string[], slug: string): readonly string[] {
  return picks.includes(slug) ? picks.filter((held) => held !== slug) : [...picks, slug];
}

/**
 * The same, with this one added whether or not it was already there.
 *
 * "Grow it anyway" is a decision and not a switch: it says yes once, and
 * pressing the same control on the same crop twice cannot quietly mean no.
 */
function withPick(picks: readonly string[], slug: string): readonly string[] {
  return picks.includes(slug) ? picks : [...picks, slug];
}

/**
 * The next state.
 *
 * Answering always clears whatever went wrong, because the gardener has just
 * done something and a stale failure under a fresh answer is the product
 * talking about a moment that has passed.
 *
 * Three functions rather than one switch of ten arms, split on the flow's own
 * seams: what the gardener said, where the flow moved to, and what it is doing
 * while they wait.
 *
 * @param state - Where the flow is.
 * @param action - What happened.
 * @returns Where it goes.
 */
function reduce(state: OnboardingState, action: Action): OnboardingState {
  switch (action.type) {
    case 'answer':
      return {
        ...state,
        answers: answersAfter(state.answers, action.patch),
        phase: { kind: 'asking' },
      };
    case 'toggle':
      return {
        ...state,
        answers: { ...state.answers, picks: togglePick(state.answers.picks, action.slug) },
      };
    case 'grow':
      return {
        ...state,
        answers: { ...state.answers, picks: withPick(state.answers.picks, action.slug) },
        plantsOpen: false,
      };
    default:
      return reduceMoving(state, action);
  }
}

/** What the gardener said, as opposed to where the flow is or what it is doing. */
type Answering = Extract<Action, { type: 'answer' | 'toggle' | 'grow' }>;

/**
 * The state a step lands on, which is this one where there is nowhere to step.
 *
 * `flow.ts` answers null at both ends of the line, and a step off either end is
 * the flow holding still rather than an error: Android's own back control fires
 * on the first screen and nothing has gone wrong.
 */
function moved(state: OnboardingState, to: Cursor | null): OnboardingState {
  return to === null ? state : { ...state, cursor: to, phase: { kind: 'asking' } };
}

/** The same, for the actions that move the gardener from one screen to another. */
function reduceMoving(state: OnboardingState, action: Exclude<Action, Answering>): OnboardingState {
  switch (action.type) {
    case 'back':
      return moved(state, backFrom(state.cursor, state.answers, state.kind));
    case 'next':
      return moved(state, nextAfter(state.cursor, state.answers, state.kind));
    case 'ask-town':
      return moved(state, TOWN_CURSOR);
    case 'plants':
      return { ...state, plantsOpen: action.open };
    default:
      return reducePhase(state, action);
  }
}

/** Moving from one screen to another, as opposed to waiting on a lookup. */
type Moving = Extract<Action, { type: 'back' | 'next' | 'ask-town' | 'plants' }>;

/** The same, for what the flow is doing while the gardener waits on a lookup. */
function reducePhase(
  state: OnboardingState,
  action: Exclude<Action, Answering | Moving>,
): OnboardingState {
  switch (action.type) {
    case 'working':
      return { ...state, phase: { kind: 'working' } };
    case 'failed':
      return { ...state, phase: { kind: 'failed', message: action.message } };
    case 'matches':
      return { ...state, matches: action.matches, phase: { kind: 'asking' } };
    default:
      return { ...state, town: action.town };
  }
}

/**
 * The place a device fix and its reverse-geocoded address make, or nothing.
 *
 * The town is the one field with no fallback. `expo-location` gives `city` on
 * most devices and `subregion` on the ones that call it a county, and offline
 * it gives neither, which is not a place: `geocode.ts` says so and the screen
 * routes to the town question instead.
 *
 * @param coords - What the device measured.
 * @param address - What its own reverse geocoder made of that, where it ran.
 * @returns The fix, or null where there is no town in it.
 */
function deviceFixFrom(
  coords: { readonly latitude: number; readonly longitude: number },
  address: Device.LocationGeocodedAddress | undefined,
): DeviceFix | null {
  if (address === undefined) return null;
  const city = address.city ?? address.subregion;
  if (city === null) return null;
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    city,
    region: address.region,
    country: address.isoCountryCode,
  };
}

/** Every curated crop, as the list the shortlist narrows. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/** What onboarding hands its screens. */
export interface OnboardingHandle {
  readonly state: OnboardingState;
  /** The catalogue the shortlist is narrowed from. */
  readonly catalogue: readonly CropRecord[];
  /** Steps back, where there is anywhere to step back to. */
  readonly back: () => void;
  /**
   * Whether this screen has anywhere to step back to.
   *
   * The frame draws no back control at all where this is false, which is what
   * `OnboardingFrame` documents a null handler as meaning: "a screen with no way
   * back". The first screen of a first garden is the one that answers false, and
   * it had been drawing a chevron that moved focus and nothing else.
   *
   * The way out of adding a space counts as somewhere, because the second flow
   * is a screen pushed over the Garden tab and backing off its first question
   * leaves it. See `onLeave`.
   */
  readonly hasWayBack: boolean;
  /** Records an answer without moving. */
  readonly answer: (patch: Partial<OnboardingAnswers>) => void;
  /** Records an answer and moves on, which is what a choice does. */
  readonly choose: (patch: Partial<OnboardingAnswers>) => void;
  /** Moves on without recording anything, which is what a Next does. */
  readonly next: () => void;
  /** Reads the device's location, once, and derives the climate for it. */
  readonly useMyLocation: () => void;
  /**
   * Opens the screen that takes a typed town.
   *
   * A destination rather than a step, because two screens reach it and neither
   * is the one in front of it: step one's quiet control, and the card a step
   * draws when it finds it has no place to draw from.
   */
  readonly typeATown: () => void;
  /** Types into the town field. */
  readonly setTown: (town: string) => void;
  /** Looks up the typed town, and derives the climate for what it finds. */
  readonly findTown: () => void;
  /** Takes one of several matches, and derives the climate for it. */
  readonly takeMatch: (place: GardenLocation) => void;
  /**
   * How much room the plan leaves this flow, which the screens state.
   *
   * On the shortlist it is what decides whether one more crop can be ticked,
   * and on the count question it is what decides how many answers are offered.
   */
  readonly room: FlowRoom;
  /**
   * Ticks or unticks a crop.
   *
   * Ticking past what the plan holds does nothing at all, which is why the
   * shortlist says what the ceiling is before the gardener presses a tick that
   * will not take. Unticking is never refused.
   */
  readonly toggle: (slug: string) => void;
  /** Opens or closes the escape route behind the shortlist. */
  readonly openPlants: (open: boolean) => void;
  /**
   * Plants a crop that will struggle here, and closes the list.
   *
   * `scenario-plant-list.html` also has it file the reason in the diary on the
   * day it was chosen, "so when the frost takes it in October the diary already
   * says why". Onboarding writes no diary, so that half belongs to the diary and
   * is not invented here.
   */
  readonly growAnyway: (slug: string) => void;
  /** Writes the garden and its first season, which ends the flow. */
  readonly finish: () => void;
}

/**
 * The season, in the shape it is written down in.
 *
 * The same shape `tools/season-seed` writes and the same shape Supabase will
 * hand over, which is what lets `seasonFromWire` be the one place any of the
 * three becomes a drawn season.
 *
 * @param space - The space onboarding built.
 * @param crops - The curated record behind every crop it planted.
 * @param season - What the engine released, day by day.
 * @param forecast - What it was planned against.
 * @returns The season, ready to store.
 */
function wireOf(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  season: PlannedSeason,
  forecast: Forecast,
): WireSeededSeason {
  return {
    spaces: [space],
    crops: Object.fromEntries(crops),
    climate: season.climate,
    climateWarning: season.climateWarning,
    forecast,
    timeBudget: season.timeBudget,
    // Built once and never rebuilt, so there is nothing to say about what moved.
    replan: null,
    days: season.season.days.map((day) => ({
      date: day.date,
      released: day.released.map((candidate) => ({
        ...candidate,
        window_start: candidate.window_start.toISOString(),
        window_end: candidate.window_end.toISOString(),
      })),
    })),
  };
}

/** The curated record behind every crop this space plants, keyed by slug. */
function plantedCrops(space: GardenSpace): ReadonlyMap<string, CropRecord> {
  const grown = new Map<string, CropRecord>();
  for (const planting of space.plantings) {
    const record = CROP_CATALOGUE[planting.crop_slug];
    if (record !== undefined) grown.set(planting.crop_slug, record);
  }
  return grown;
}

/** What a flow is opened with. */
export interface FlowOptions {
  /**
   * The gardener's own units, which decide which band table an answer indexes
   * and therefore what figure it means.
   */
  readonly units: UnitPreferences;
  /** Which flow: a first garden, or one more space in a garden that exists. */
  readonly kind: FlowKind;
  /** What the account already answers, or null for a first garden. */
  readonly carried: CarriedAnswers | null;
  /**
   * How much room the gardener's plan leaves this flow.
   *
   * The flow is told what it may describe and never which plan the gardener is
   * on, so nothing in `onboarding/` knows a tier exists. `entitlement/caps.ts`
   * works it out and `navigation.tsx` and `app.tsx` hand it over: a first garden
   * gets the whole of what the plan allows, and one more space gets whatever
   * the garden has not already spent.
   */
  readonly room: FlowRoom;
  /**
   * Where the flow opens, for the visual harness alone.
   *
   * It needs to photograph a screen without walking a device fix and two
   * network lookups to reach it. See `use-onboarding.harness.ts`.
   */
  readonly start?: OnboardingState;
  /**
   * What stepping back off the first screen does.
   *
   * The second flow is a screen pushed over the Garden tab, so the way back off
   * its first question is the way out of adding a space at all. The first flow
   * has nowhere to go and passes nothing.
   */
  readonly onLeave?: () => void;
  /** What finishing does, once the garden has been written. */
  readonly onFinished?: () => void;
}

/**
 * The flow.
 *
 * @param options - Which flow, the units, what is carried over and the two ways out.
 * @returns Everything the screens read and every handler they call.
 */
export function useOnboarding(options: FlowOptions): OnboardingHandle {
  const { units, kind, carried, room, start, onLeave, onFinished } = options;
  const [state, dispatch] = useReducer(reduce, start ?? startFor(kind, carried));
  const clock = useClock();
  const store = useSeasonStore();

  /** Derives the climate for a place and lands the gardener on step 1c. */
  const settle = async (location: GardenLocation): Promise<void> => {
    dispatch({ type: 'working' });
    try {
      const climate = await climateFor(location, clock);
      dispatch({ type: 'answer', patch: { place: { location, climate } } });
      dispatch({ type: 'next' });
    } catch {
      dispatch({ type: 'failed', message: COULD_NOT_LOOK });
    }
  };

  /** Reads the device's own fix, once, and turns it into a place. */
  const readDevice = async (): Promise<void> => {
    // The lowest accuracy the platform offers, because a climate cell is
    // rounded to a tenth of a degree and a metre of precision would cost
    // battery to be thrown away.
    const fix = await Device.getCurrentPositionAsync({ accuracy: Device.Accuracy.Low });
    const [address] = await Device.reverseGeocodeAsync(fix.coords);
    const found = deviceFixFrom(fix.coords, address);
    if (found === null) {
      dispatch({ type: 'failed', message: LOCATION_FAILED });
      return;
    }
    await settle(await placeFromDevice(found));
  };

  const useMyLocation = async (): Promise<void> => {
    dispatch({ type: 'working' });
    const granted = await Device.requestForegroundPermissionsAsync();
    if (!granted.granted) {
      dispatch({ type: 'failed', message: LOCATION_REFUSED });
      return;
    }
    try {
      await readDevice();
    } catch {
      dispatch({ type: 'failed', message: LOCATION_FAILED });
    }
  };

  /**
   * What a town search turns into: nowhere, several places, or one place.
   *
   * One match settles straight away rather than offering a list of one, which
   * would make the gardener confirm what they already typed.
   */
  const takeMatches = async (found: readonly GardenLocation[]): Promise<void> => {
    const only = found.length === 1 ? found[0] : undefined;
    if (only !== undefined) {
      await settle(only);
      return;
    }
    dispatch(
      found.length === 0
        ? { type: 'failed', message: NO_SUCH_PLACE }
        : { type: 'matches', matches: found },
    );
  };

  const findTown = async (): Promise<void> => {
    dispatch({ type: 'working' });
    try {
      await takeMatches(await searchPlaces(state.town));
    } catch {
      dispatch({ type: 'failed', message: COULD_NOT_LOOK });
    }
  };

  /**
   * The garden the answers describe, which both flows build the same way, or
   * null where they could not make one.
   *
   * `spaceFrom` ends on the domain's own schema, and a garden it refuses is a
   * defect in this app rather than something a gardener can cause. It is caught
   * all the same, because the alternative is a control that greys out, un-greys
   * and says nothing.
   */
  const builtSpace = (answers: CompletedAnswers, at: Date): GardenSpace | null => {
    try {
      return spaceFrom({
        id: `space-${String(at.getTime())}`,
        answers,
        units,
        plannedOn: at.toISOString().slice(0, ISO_DATE_LENGTH),
        catalogue: CROP_CATALOGUE,
      });
    } catch {
      return null;
    }
  };

  /** The first garden, planned from scratch and written down. */
  const plantFirstGarden = async (
    space: GardenSpace,
    answers: CompletedAnswers,
    at: Date,
  ): Promise<void> => {
    const forecast = await forecastFor(answers.place.location, at);
    const grown = plantedCrops(space);
    const season = plannedSeason({
      spaces: [space],
      crops: grown,
      forecast,
      climate: answers.place.climate,
      timeBudget: answers.timeBudget,
    });
    store.plant(wireOf(space, grown, season, forecast));
  };

  /**
   * One more space, with the whole plan rebuilt around it.
   *
   * A fresh forecast rather than the one the season already holds, because a
   * plan rebuilt from today has to be rebuilt against the weather from today.
   * The store is what rebuilds, so the rebuild reads whatever season React is
   * actually holding rather than the one this render was drawn with.
   */
  const addAnotherSpace = async (
    space: GardenSpace,
    answers: CompletedAnswers,
    at: Date,
  ): Promise<void> => {
    const forecast = await forecastFor(answers.place.location, at);
    store.addSpace({ space, crops: plantedCrops(space), forecast, today: deviceDateOf(at) });
    onFinished?.();
  };

  const finish = async (): Promise<void> => {
    const { answers } = state;
    if (!isComplete(answers)) return;
    dispatch({ type: 'working' });
    const space = builtSpace(answers, clock);
    if (space === null) {
      dispatch({ type: 'failed', message: COULD_NOT_FINISH });
      return;
    }
    const outcome = await finishGarden({
      plant: async () =>
        state.kind === 'another-space'
          ? addAnotherSpace(space, answers, clock)
          : plantFirstGarden(space, answers, clock),
      // After the device holds it, and never before: a garden the gardener has
      // just built must not be lost to a database that is briefly not there.
      // Nothing is said about a write that did not happen, because nothing has
      // been lost and there is nothing the gardener could do.
      publish: async () =>
        writeGarden(postGarden, {
          space,
          cell: answers.place.climate,
          crops: plantedCrops(space),
        }),
    });
    if (outcome.kind === 'failed') {
      // Its own sentence rather than the map's. Nothing here looks a place up:
      // the forecast is fetched and the season is planned, and both happen
      // after every answer has been given, so what the gardener needs told is
      // that their answers are still here.
      dispatch({ type: 'failed', message: COULD_NOT_FINISH });
    }
  };

  return {
    state,
    catalogue: CATALOGUE,
    // Somewhere to go, or a way out of the flow. Asked of `flow.ts` rather than
    // of the cursor, so the one module that knows the order is the one that
    // answers whether this screen has anything behind it.
    hasWayBack: backFrom(state.cursor, state.answers, state.kind) !== null || onLeave !== undefined,
    back: () => {
      // The way out of the second flow is the way back off its first question,
      // which `flow.ts` answers null for. The reducer holds still on a null, so
      // asking it here is what tells the two apart.
      if (backFrom(state.cursor, state.answers, state.kind) === null) onLeave?.();
      dispatch({ type: 'back' });
    },
    answer: (patch) => {
      dispatch({ type: 'answer', patch });
    },
    choose: (patch) => {
      dispatch({ type: 'answer', patch });
      dispatch({ type: 'next' });
    },
    next: () => {
      dispatch({ type: 'next' });
    },
    useMyLocation: () => {
      void useMyLocation();
    },
    typeATown: () => {
      dispatch({ type: 'ask-town' });
    },
    setTown: (town) => {
      dispatch({ type: 'town', town });
    },
    findTown: () => {
      void findTown();
    },
    takeMatch: (place) => {
      void settle(place);
    },
    room,
    toggle: (slug) => {
      if (refusesPick(state.answers.picks, slug, room.plantings)) return;
      dispatch({ type: 'toggle', slug });
    },
    openPlants: (open) => {
      dispatch({ type: 'plants', open });
    },
    growAnyway: (slug) => {
      if (refusesPick(state.answers.picks, slug, room.plantings)) return;
      dispatch({ type: 'grow', slug });
    },
    finish: () => {
      void finish();
    },
  };
}
