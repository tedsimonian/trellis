import type { CropRecord } from '@trellis/crop-schema/pure';
import type { StartingRoute } from '@trellis/task-engine';
import type {
  ClimateCell,
  GardenSpace,
  Location as GardenLocation,
  UnitPreferences,
} from '@trellis/domain';
import { useEffect, useReducer, useRef } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { placeFor } from '../garden/identities';
import { readIdentities, rememberSpace } from '../garden/identity-store';
import { readMeasuredCell } from '../garden/measured-cell-store';
import { mintOneAtATime } from '../garden/minting';
import { NO_MEASUREMENT } from '../garden/measured-cells';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { deviceDateOf } from '../day/calendar';
import { refusesPick, type FlowRoom } from '../entitlement/caps';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';
import { wireOf } from '../season/wire';
import { NO_ANSWERS, answersAfter, togglePick, withPick, type OnboardingAnswers } from './answers';
import {
  routeChosen,
  routesAfterPicks,
  routesToAsk,
  routeAsk,
  type RouteJudgement,
  type RouteAsk,
} from './route';
import { COULD_NOT_FINISH } from './copy';
import type { CarriedAnswers } from './carry-over';
import { backFrom, firstCursor, nextAfter, TOWN_CURSOR, type Cursor } from './flow';
import { refusesGrowAnyway, type GrowOutcome } from './grow-anyway';
import { postGarden, postSpace } from './post-garden';
import {
  finishGarden,
  mintedIn,
  notWritten,
  writeGarden,
  writeSpace,
  type GardenWriteOutcome,
} from './publish';
import { placeFinder } from './place-finder';
import { forecastFor, plannedSeason } from './season-for';
import type { ShortlistRow } from './shortlist';
import { isComplete, spaceFrom, type CompletedAnswers } from './space';
import type { FlowKind, OnboardingRoute } from './steps';
import { countsAsAStep, stepOf } from './steps';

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
 *
 * Three of those four are `onboarding/place-finder.ts`, which is the location
 * question itself and is shared with the gardener changing the city a new bed
 * is planned against. What stays here is where the answer goes.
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
  /**
   * Whether the list of what is already growing is open over question six.
   *
   * A second overlay rather than a screen on the line, for the reason
   * `plantsOpen` is one: it is opened over whichever question is up and closed
   * again, and it carries the step number of the question it opened from. See
   * `steps.ts`.
   */
  readonly growingOpen: boolean;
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
    growingOpen: false,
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
  /**
   * Ticks or unticks a crop, on the day it was pressed.
   *
   * The day rides on the press because the reducer has no clock and the
   * recommendation about how a crop is started is a judgement about a day. The
   * day the crop was picked is the honest one to make it on: it is the day the
   * gardener was standing in and the day the sowing windows were read against.
   */
  | { readonly type: 'toggle'; readonly slug: string; readonly at: Date }
  | { readonly type: 'grow'; readonly slug: string; readonly at: Date }
  /** Settles how one picked crop is started, and steps to the next one. */
  | { readonly type: 'route'; readonly slug: string; readonly route: StartingRoute }
  | { readonly type: 'plants'; readonly open: boolean }
  /** Names or unnames one crop as already growing in the container. */
  | { readonly type: 'growing'; readonly slug: string }
  /** Opens or closes the list of what is already growing. */
  | { readonly type: 'growing-open'; readonly open: boolean };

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
        answers: picked(state.answers, togglePick(state.answers.picks, action.slug), action.at),
      };
    case 'grow':
      return {
        ...state,
        answers: picked(state.answers, withPick(state.answers.picks, action.slug), action.at),
        plantsOpen: false,
      };
    case 'growing':
      return {
        ...state,
        answers: {
          ...state.answers,
          growing: togglePick(state.answers.growing, action.slug),
        },
      };
    case 'route':
      return {
        ...state,
        answers: {
          ...state.answers,
          routes: routeChosen(state.answers.routes, action.slug, action.route),
        },
      };
    default:
      return reduceMoving(state, action);
  }
}

/**
 * The answers after a tick moved, with the route recommendations kept in step.
 *
 * The recommendation is worked out here rather than on the screen that asks,
 * because a screen that recomputed it would recompute it on a later day than the
 * one the gardener ticked on and could quietly change its mind between the tick
 * and the question.
 *
 * @param answers - Everything said so far.
 * @param picks - What is ticked now.
 * @param at - The day the tick was pressed.
 * @returns The answers.
 */
function picked(answers: OnboardingAnswers, picks: readonly string[], at: Date): OnboardingAnswers {
  return {
    ...answers,
    picks,
    routes: routesAfterPicks({
      held: answers.routes,
      picks,
      catalogue: CATALOGUE,
      judgement: judgementFrom(answers, at),
    }),
  };
}

/**
 * What the route question is judged against, or null before there is a place.
 *
 * Null is unreachable through either flow, because both answer where the
 * gardener is and where they will grow long before a crop can be ticked. It is
 * null rather than thrown because a missing answer is a routing question and not
 * a crash, which is the same reading `questionCount` takes of the same absence.
 *
 * No soil temperature, and that is the honest answer rather than a gap: neither
 * flow holds a forecast until the garden is planted. Adding a plant to a garden
 * that already exists reads the season's own; see `garden/add-planting.ts`.
 */
function judgementFrom(answers: OnboardingAnswers, at: Date): RouteJudgement | null {
  const { place, exposure } = answers;
  if (place === null || exposure === null) return null;
  return { climate: place.climate, exposure, at, soilTemperatureC: null };
}

/** What the gardener said, as opposed to where the flow is or what it is doing. */
type Answering = Extract<Action, { type: 'answer' | 'toggle' | 'grow' | 'route' | 'growing' }>;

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
    case 'growing-open':
      return { ...state, growingOpen: action.open };
    default:
      return reducePhase(state, action);
  }
}

/** Moving from one screen to another, as opposed to waiting on a lookup. */
type Moving = Extract<Action, { type: 'back' | 'next' | 'ask-town' | 'plants' | 'growing-open' }>;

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
   * Opens or closes the list of what is already growing in the container.
   *
   * Opened by answering question six's second screen with a yes, and closed by
   * the control at the foot of the list, which is also what moves the flow on to
   * whatever follows question six.
   */
  readonly openGrowing: (open: boolean) => void;
  /**
   * Names or unnames one crop as already growing in the container.
   *
   * The slug and never the row, which is where this parts from `grow`: that one
   * takes a row because one of the nine struggles is refused, and nothing on
   * this list is refused. The product suggests and never gates, and a plant the
   * gardener is looking at is not a suggestion at all.
   *
   * The plan's own ceiling is not read either, for the reason the row carries no
   * refusal: a bed that already has plants in it has them whether or not a plan
   * would have paid for them, and hiding one would leave the product planning a
   * garden it knows is not the garden.
   */
  readonly nameGrowing: (slug: string) => void;
  /**
   * Closes the list of what is already growing, and moves on.
   *
   * Two acts in one press because they are one act to the gardener: the list is
   * done with and the flow carries on to whatever follows question six. It is
   * the flow's own so that neither the drawing nor the two surfaces that use it
   * hold a second answer to what finishing the list means.
   */
  readonly doneGrowing: () => void;
  /**
   * Plants a crop taken off the plant list, and closes the list.
   *
   * One act for both of the list's groups, because it is one act: the gardener
   * saying they want this crop. Only the words on the control differ, and the
   * screen picks those; see `PlantCard` in `screens/onboarding/crops.tsx` for
   * why the fitting group has a control at all as of 21 August 2026.
   *
   * Takes the row rather than the slug because the answer depends on how the
   * crop does not fit: `grow-anyway.ts` refuses the one struggle the gardener
   * has nothing to overrule, and a crop that fits has no struggle to refuse. It
   * answers what the press did, so the screen can say so; a control that
   * silently does nothing is its own defect.
   *
   * `scenario-plant-list.html` also has it file the reason in the diary on the
   * day it was chosen, "so when the frost takes it in October the diary already
   * says why". Onboarding writes no diary, so that half belongs to the diary and
   * is not invented here.
   */
  readonly grow: (row: ShortlistRow) => GrowOutcome;
  /**
   * The route question the flow is standing on, or null where there is none.
   *
   * Null on every screen but `Route`, and null on `Route` itself where the crop
   * the cursor names is not in the catalogue, which is what
   * `screens/missing-answer-screen.tsx` is for. It is built here rather than in
   * the screen because it reads the clock and the catalogue, which is the same
   * division every other screen in this flow keeps.
   */
  readonly routeAsked: RouteAsk | null;
  /**
   * Whether the route question on screen is the last screen of the flow.
   *
   * True on the last of them under setting up, where the shortlist used to be
   * the flow's last screen and now hands on to these. The screen that carries
   * the control ending a flow is the one screen whose choices mark without
   * moving on, which is `QuestionFoot`'s own rule about the counting panel said
   * about a different screen for the same reason: a choice cannot be the way
   * forward on a screen whose way forward plants the garden.
   */
  readonly routeEndsTheFlow: boolean;
  /** Settles how one picked crop is started, and steps to the next question. */
  readonly chooseRoute: (route: StartingRoute) => void;
  /** Writes the garden and its first season, which ends the flow. */
  readonly finish: () => void;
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
   * The climate cell the place the account already holds this garden at, or
   * null where there is no such place.
   *
   * A bed joins that place only where it is in the same city, which is what the
   * captain's decision of 24 August 2026 makes possible: a gardener can change
   * the city a new bed is planned against, so the next bed really can be
   * somewhere else. Null for a first garden, which has no place to join.
   */
  readonly gardenCell: string | null;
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
 * Records which steps of a flow a gardener actually got to.
 *
 * Setting up is the longest thing this product asks of anybody before it has
 * given them anything, and nothing today can say which of the seven steps
 * somebody stops at. This is the whole of the answer to that: the flow, and a
 * step number off `steps.ts`, and nothing else. No answer given on any of those
 * screens travels with it, so the measurement says where a gardener got to and
 * nothing at all about the garden they were describing.
 *
 * Each step is recorded once per flow rather than once per screen, and the two
 * differ: step 3 of the first flow takes several screens and the gardener was
 * promised seven steps, so a screen apiece would count a step the product never
 * claimed to have. The set is what makes walking back and forward over one step
 * one arrival rather than three.
 *
 * The preface is not a step and is left out here for exactly the reason
 * `countsAsAStep` leaves it out of the counter: it asks nothing.
 *
 * @param kind - Which flow.
 * @param route - The screen the flow is on.
 */
function useStepsReached(kind: FlowKind, route: OnboardingRoute): void {
  // Every step already recorded. A ref rather than state, because nothing here
  // is drawn and a re-render would be a measurement changing what a gardener
  // sees.
  const recorded = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!countsAsAStep(route)) return;
    const step = stepOf(kind, route);
    if (recorded.current.has(step)) return;
    recorded.current.add(step);
    recordAnalytics({ name: 'setting.up.reached', flow: kind, step });
  }, [kind, route]);
}

/**
 * The flow.
 *
 * @param options - Which flow, the units, what is carried over and the two ways out.
 * @returns Everything the screens read and every handler they call.
 */
export function useOnboarding(options: FlowOptions): OnboardingHandle {
  const { units, kind, carried, gardenCell, room, start, onLeave, onFinished } = options;
  const [state, dispatch] = useReducer(reduce, start ?? startFor(kind, carried));
  const clock = useClock();
  const store = useSeasonStore();
  useStepsReached(state.kind, state.cursor.route);

  /**
   * The location question, which this flow shares with changing a city.
   *
   * `onboarding/place-finder.ts` holds the three acts a screen of that question
   * can start; what is this flow's own is where the answer goes, which is an
   * answer and a step forward. See `screens-your-city.html`, which is why the two
   * flows share one implementation of finding a city.
   */
  const finder = placeFinder(
    {
      working: () => {
        dispatch({ type: 'working' });
      },
      failed: (message) => {
        dispatch({ type: 'failed', message });
      },
      found: (place) => {
        dispatch({ type: 'answer', patch: { place } });
        dispatch({ type: 'next' });
      },
      matched: (matches) => {
        dispatch({ type: 'matches', matches });
      },
    },
    clock,
  );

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
    store.plant(wireOf({ spaces: [space], crops: grown, planned: season }));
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

  /**
   * The measured cell to hand over with this garden, or null where there is
   * none to hand.
   *
   * The first flow measured it a moment ago and `settle` wrote it down, so the
   * answer in hand is the measurement. The second flow never measured anything:
   * `onboarding/carry-over.ts` carries the season's own cell over, which is the
   * guarded reading the plan was built against and not what the archive said,
   * and `climate_cells` records the measurement because the terrain guard runs
   * where a cell is read. So the second flow reads back what this handset
   * measured rather than sending what it is holding.
   *
   * Null is a garden that is not sent. A handset with no measurement recorded
   * has none to send and none it could honestly work out, and the garden stays
   * whole on the phone exactly as it would have.
   *
   * **The second flow reaches this only where it has no place to join.** A bed
   * joining a place the account already holds goes through `add_space`, which
   * takes no cell at all because the place it names already carries one. So the
   * handset that measured nothing now loses a bed only when it also cannot name
   * the garden's place; see `handOver`.
   *
   * @param answers - Every answer the gardener gave.
   * @returns The measured cell, or null.
   */
  const measuredCell = async (answers: CompletedAnswers): Promise<ClimateCell | null> =>
    state.kind === 'another-space'
      ? await readMeasuredCell(answers.place.climate.cell_key)
      : answers.place.climate;

  /**
   * Hands one space to the account: into the place it already holds, or with a
   * place of its own.
   *
   * **A bed joins the place the garden is already known by.** `create_garden`
   * mints a fresh `locations` row on every call, so calling it for every bed
   * leaves a gardener with four rows describing the one place this product
   * itself never asks them for twice. `add_space` is the write for a bed, and
   * `garden/identities.ts` is what can name the place.
   *
   * **Setting up never takes that route**, whatever the ledger holds: a
   * gardener at the first flow has no garden, so there is no place of theirs a
   * bed could join, and a place left over from a garden this handset no longer
   * draws is not one to attach a new garden to.
   *
   * A ledger that names no place at all falls back to the write that makes one,
   * which is a garden that never reached the account and a garden whose
   * identities were never kept. Both are a handset with nothing to attach to.
   *
   * @param space - The space the gardener just described.
   * @param answers - Every answer they gave.
   * @returns Whether the account now holds it.
   */
  const handOver = async (
    space: GardenSpace,
    answers: CompletedAnswers,
  ): Promise<GardenWriteOutcome> => {
    // The bed joins the place the account holds only where it is in the same
    // city. A gardener who has changed the city is describing a bed somewhere
    // else, and `add_space` takes no cell at all: joining would file the new bed
    // under the old city's climate and plan it against frost dates that are not
    // its own. The cells are compared rather than the labels, because the cell
    // is what a bed is planned from and two names for one rounded coordinate are
    // one climate.
    const joinsThePlace =
      state.kind === 'another-space' && answers.place.climate.cell_key === gardenCell;
    const place = joinsThePlace ? placeFor(await readIdentities()) : null;
    if (place !== null) {
      return await writeSpace(postSpace, { space, location: place, crops: plantedCrops(space) });
    }
    const cell = await measuredCell(answers);
    if (cell === null) return notWritten(NO_MEASUREMENT);
    return await writeGarden(postGarden, {
      space,
      cell,
      crops: plantedCrops(space),
      // The week step 6 asked for, written with the garden it planned. It is the
      // one answer a rebuild has to spend rather than guess, so a garden read
      // back onto a new handset needs it to have travelled.
      timeBudget: answers.timeBudget,
    });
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
      // Nothing is said on the screen about a write that did not happen, and
      // the reason is no longer dropped here: `writeGarden` puts it in the log
      // before it answers. `publish.ts` says why the screen is still silent,
      // what stopped being true on 14 August 2026, and which design request is
      // waiting on an answer.
      //
      // It takes its turn through `garden/minting.ts`, and the turn covers the
      // ledger as well as the write. The catch-up in `garden/catch-up.ts` reads
      // the account and mints a garden it finds no row for, and its own trigger
      // fires the moment the season lands on the device, which is while this is
      // still in the air: without the turn it would read an account this write
      // has not reached yet and the gardener would end up with two gardens.
      publish: async () =>
        mintOneAtATime(async () => {
          const written = await handOver(space, answers);
          // What the database calls the rows it just wrote, written down beside
          // the garden. Without it the app holds no identifier for the container
          // a later plant would go into, which is what stopped adding one from
          // ever reaching the database, and no identifier for the place a later
          // bed joins. See `garden/identities.ts`.
          const minted = mintedIn(written);
          if (minted !== null) await rememberSpace(space.id, minted);
          return written;
        }),
    });
    if (outcome.kind === 'failed') {
      // Its own sentence rather than the map's. Nothing here looks a place up:
      // the forecast is fetched and the season is planned, and both happen
      // after every answer has been given, so what the gardener needs told is
      // that their answers are still here.
      dispatch({ type: 'failed', message: COULD_NOT_FINISH });
      return;
    }
    // The other end of the measurement `useStepsReached` takes. It is recorded
    // here rather than where the account is written, because the gardener has a
    // garden the moment the device holds one: a write that did not reach the
    // account is a garden still whole on the phone, and counting that as an
    // abandoned flow would say something untrue about the product.
    recordAnalytics({ name: 'setting.up.finished', flow: state.kind });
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
      void finder.useMyLocation();
    },
    typeATown: () => {
      dispatch({ type: 'ask-town' });
    },
    setTown: (town) => {
      dispatch({ type: 'town', town });
    },
    findTown: () => {
      void finder.findTown(state.town);
    },
    takeMatch: (place) => {
      void finder.takeMatch(place);
    },
    room,
    toggle: (slug) => {
      if (refusesPick(state.answers.picks, slug, room.plantings)) return;
      dispatch({ type: 'toggle', slug, at: clock });
    },
    openPlants: (open) => {
      dispatch({ type: 'plants', open });
    },
    openGrowing: (open) => {
      dispatch({ type: 'growing-open', open });
    },
    nameGrowing: (slug) => {
      dispatch({ type: 'growing', slug });
    },
    doneGrowing: () => {
      dispatch({ type: 'growing-open', open: false });
      dispatch({ type: 'next' });
    },
    grow: (row) => {
      if (refusesGrowAnyway(row.struggle)) return 'no_route';
      const slug = row.crop.slug;
      if (refusesPick(state.answers.picks, slug, room.plantings)) return 'no_room';
      dispatch({ type: 'grow', slug, at: clock });
      return 'picked';
    },
    routeAsked: askedNow(state, clock),
    routeEndsTheFlow: endsTheFlow(state),
    chooseRoute: (route) => {
      const asked = routesToAsk(state.answers.routes)[state.cursor.question];
      if (asked === undefined) return;
      dispatch({ type: 'route', slug: asked.slug, route });
      // A choice is its own way forward, except where there is nowhere forward
      // to go: on the flow's last screen the mark is the whole of the press and
      // the control at the foot is what ends it.
      if (!endsTheFlow(state)) dispatch({ type: 'next' });
    },
    finish: () => {
      void finish();
    },
  };
}

/**
 * Whether the screen the cursor is on has nothing after it.
 *
 * Read off `nextAfter` rather than by naming a route, so it stays true of
 * whichever screen the line ends on rather than of the one it ends on today.
 *
 * @param state - Where the gardener is and everything they have said.
 * @returns True on the flow's last screen.
 */
function endsTheFlow(state: OnboardingState): boolean {
  return nextAfter(state.cursor, state.answers, state.kind) === null;
}

/**
 * The route question the cursor is standing on, or null where it is on any other
 * screen.
 *
 * The judgement is made again here rather than stored with the answer, because
 * the words on the screen state what the product would do and re-reading them is
 * how they stay true if the day turns over while the flow is open. What is
 * stored is the answer alone, so nothing the gardener pressed can move under
 * them.
 *
 * @param state - Where the flow is and what it has been told.
 * @param at - The instant the app is working from.
 * @returns The screen, or null.
 */
function askedNow(state: OnboardingState, at: Date): RouteAsk | null {
  if (state.cursor.route !== 'Route') return null;
  const asked = routesToAsk(state.answers.routes)[state.cursor.question];
  const judgement = judgementFrom(state.answers, at);
  if (asked === undefined || judgement === null) return null;
  return routeAsk(asked, CATALOGUE, judgement);
}
