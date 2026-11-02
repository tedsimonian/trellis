import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  type ClimateCell,
  type GardenSpace,
  type Location as GardenLocation,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';
import { useEffect, useReducer, useRef } from 'react';

import { recordAnalytics } from '../analytics/use-analytics';
import { placeFor } from '../model/identities';
import { readIdentities, rememberSpace } from './identity-store';
import { readMeasuredCell } from './measured-cell-store';
import { mintOneAtATime } from './minting';
import { NO_MEASUREMENT } from '../model/measured-cells';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { deviceDateOf } from '../model/calendar';
import { logFailure } from '../crash/log';
import { refusesPick, type FlowRoom } from '../entitlement/caps';
import { useClock } from '../device/use-clock';
import { useSeasonStoreIfAny } from '../store/season';
import { wireOf } from '../season/wire';
import {
  NO_ANSWERS,
  answersAfter,
  containerEdited,
  greenhouseFrom,
  purposeOf,
  togglePick,
  withPick,
  type ContainerEdit,
  type ContainerPlan,
  type HowFarAlong,
  type OnboardingAnswers,
  type PurposeAnswer,
  type StartingAnswer,
} from '../model/answers';
import {
  alongChosen,
  routeChosen,
  routesAfterPicks,
  routeAsks,
  type RouteJudgement,
  type RouteAsk,
  type StartingChoice,
} from './starting-route';
import { clearSetupDraft, saveSetupDraft } from './setup-draft-store';
import type { SetupDraft } from './setup-draft';
import { COULD_NOT_FINISH } from './onboarding-copy';
import type { CarriedAnswers } from './carry-over';
import {
  answeredAt,
  backFrom,
  CATALOGUE_CURSOR,
  firstCursor,
  nextAfter,
  SHORTLIST_CURSOR,
  PLACE_CURSOR,
  type Cursor,
} from './flow';
import { plansFor } from './recommend';
import { refusesGrowAnyway, type GrowOutcome, type GrowRequest } from './grow-anyway';
import { postGarden, postSpace } from './post-garden';
import {
  finishGarden,
  mintedIn,
  notWritten,
  writeGarden,
  writeSpace,
  type GardenWriteOutcome,
} from './publish';
import { placeFinder, type PlaceFailureCause, type WorkingOn } from './place-finder';
import { forecastFor, plannedSeason } from '../season/season-for';
import { isComplete, spaceFrom, spaceLabelForPlans, type CompletedAnswers } from './space';
import type { FlowKind, OnboardingRoute } from '../model/steps';
import { stepOf, totalSteps } from '../model/steps';

const SEARCH_FROM = 2;

const SEARCH_AFTER_MS = 350;

const GARDEN_NOT_PLANNED = 'the garden could not be planned';

export type Phase =
  | { readonly kind: 'asking' }
  | { readonly kind: 'working' }
  | { readonly kind: 'failed'; readonly message: string };

export type PlacePhase =
  | { readonly kind: 'asking' }
  | { readonly kind: 'working'; readonly on: WorkingOn }
  | { readonly kind: 'failed'; readonly message: string; readonly cause: PlaceFailureCause };

export interface OnboardingState {
  readonly kind: FlowKind;
  readonly cursor: Cursor;
  readonly answers: OnboardingAnswers;
  readonly phase: PlacePhase;
  readonly matches: readonly GardenLocation[];
  readonly unmatched: string | null;
  readonly town: string;
}

function startFor(
  kind: FlowKind,
  carried: CarriedAnswers | null,
  draft: SetupDraft | null,
): OnboardingState {
  if (draft !== null) {
    const { cursor, answers, town } = draft;
    return { cursor, answers, town, kind, phase: { kind: 'asking' }, matches: [], unmatched: null };
  }
  return {
    kind,
    cursor: firstCursor(kind),
    answers: carried === null ? NO_ANSWERS : { ...NO_ANSWERS, ...carried },
    phase: { kind: 'asking' },
    matches: [],
    unmatched: null,
    town: '',
  };
}

type Action =
  | { readonly type: 'back' }
  | { readonly type: 'answer'; readonly patch: Partial<OnboardingAnswers> }
  | {
      readonly type: 'choose';
      readonly patch: Partial<OnboardingAnswers>;
      readonly from: Cursor;
    }
  | { readonly type: 'container'; readonly key: string; readonly edit: ContainerEdit }
  | { readonly type: 'next' }
  | { readonly type: 'go'; readonly cursor: Cursor }
  | { readonly type: 'working'; readonly on: WorkingOn }
  | { readonly type: 'failed'; readonly message: string; readonly cause: PlaceFailureCause }
  | {
      readonly type: 'matches';
      readonly matches: readonly GardenLocation[];
      readonly unmatched: string | null;
    }
  | { readonly type: 'town'; readonly town: string }
  | { readonly type: 'toggle'; readonly slug: string; readonly at: Date }
  | { readonly type: 'grow'; readonly slug: string; readonly at: Date }
  | { readonly type: 'pickOnly'; readonly slugs: readonly string[]; readonly at: Date }
  | {
      readonly type: 'routes';
      readonly change: (held: readonly StartingAnswer[]) => readonly StartingAnswer[];
    };

function frozen(state: OnboardingState, action: Action): boolean {
  return action.type !== 'failed' && writingTheGarden(state);
}

function reduce(state: OnboardingState, action: Action): OnboardingState {
  if (frozen(state, action)) return state;
  switch (action.type) {
    case 'answer':
      return {
        ...state,
        answers: answersAfter(state.answers, action.patch),
        phase: { kind: 'asking' },
      };
    case 'choose':
      return chosen(state, action.patch, action.from);
    case 'routes':
      return {
        ...state,
        answers: { ...state.answers, routes: action.change(state.answers.routes) },
      };
    default:
      return reducePicking(state, action);
  }
}

function chosen(
  state: OnboardingState,
  patch: Partial<OnboardingAnswers>,
  from: Cursor,
): OnboardingState {
  if (from.route !== state.cursor.route || from.question !== state.cursor.question) return state;
  const answers = answersAfter(state.answers, patch);
  return {
    ...state,
    answers,
    cursor: nextAfter(from, answers, state.kind) ?? from,
    phase: { kind: 'asking' },
  };
}

type Chosen = Extract<Action, { type: 'answer' | 'choose' | 'routes' }>;

function reducePicking(state: OnboardingState, action: Exclude<Action, Chosen>): OnboardingState {
  switch (action.type) {
    case 'container':
      return {
        ...state,
        answers: {
          ...state.answers,
          containerEdits: containerEdited(state.answers, action.key, action.edit),
        },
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
      };
    case 'pickOnly':
      return { ...state, answers: picked(state.answers, action.slugs, action.at) };
    default:
      return reduceMoving(state, action);
  }
}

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

function judgementFrom(answers: OnboardingAnswers, at: Date): RouteJudgement | null {
  const { place, exposure } = answers;
  if (place === null || exposure === null) return null;
  return {
    climate: place.climate,
    place: { exposure, greenhouse: greenhouseFrom(answers) },
    at,
    soilTemperatureC: null,
  };
}

type Picking = Extract<Action, { type: 'toggle' | 'grow' | 'pickOnly' | 'container' }>;

function moved(state: OnboardingState, to: Cursor | null): OnboardingState {
  return to === null ? state : { ...state, cursor: to, phase: { kind: 'asking' } };
}

function reduceMoving(
  state: OnboardingState,
  action: Exclude<Action, Chosen | Picking>,
): OnboardingState {
  switch (action.type) {
    case 'back':
      return moved(state, backFrom(state.cursor, state.answers, state.kind));
    case 'next':
      return moved(state, nextAfter(state.cursor, state.answers, state.kind));
    case 'go':
      return moved(state, action.cursor);
    default:
      return reducePhase(state, action);
  }
}

type Moving = Extract<Action, { type: 'back' | 'next' | 'go' }>;

function reducePhase(
  state: OnboardingState,
  action: Exclude<Action, Chosen | Picking | Moving>,
): OnboardingState {
  switch (action.type) {
    case 'working':
      return { ...state, phase: { kind: 'working', on: action.on } };
    case 'failed':
      return { ...state, phase: { kind: 'failed', message: action.message, cause: action.cause } };
    case 'matches':
      return {
        ...state,
        matches: action.matches,
        unmatched: action.unmatched,
        phase: { kind: 'asking' },
      };
    default:
      return { ...state, town: action.town, ...afterTyping(state, action.town) };
  }
}

function afterTyping(
  state: OnboardingState,
  town: string,
): Pick<OnboardingState, 'matches' | 'phase' | 'unmatched'> {
  return {
    unmatched: null,
    matches: town.trim().length < SEARCH_FROM ? [] : state.matches,
    phase: state.phase.kind === 'failed' ? { kind: 'asking' } : state.phase,
  };
}

const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

export interface OnboardingHandle {
  readonly state: OnboardingState;
  readonly catalogue: readonly CropRecord[];
  readonly plans: readonly ContainerPlan[];
  readonly defaultName: string;
  readonly editContainer: (key: string, edit: ContainerEdit) => void;
  readonly backToThePlants: () => void;
  readonly back: () => void;
  readonly hasWayBack: boolean;
  readonly answer: (patch: Partial<OnboardingAnswers>) => void;
  readonly choose: (patch: Partial<OnboardingAnswers>) => void;
  readonly answered: boolean;
  readonly next: () => void;
  readonly useMyLocation: () => void;
  readonly typeATown: () => void;
  readonly changePlace: () => void;
  readonly seeEverything: () => void;
  readonly setTown: (town: string) => void;
  readonly findTown: () => void;
  readonly takeMatch: (place: GardenLocation) => void;
  readonly room: FlowRoom;
  readonly toggle: (slug: string) => void;
  readonly chooseGoal: (purpose: PurposeAnswer) => void;
  readonly pickOnly: (slugs: readonly string[]) => void;
  readonly grow: (asked: GrowRequest) => GrowOutcome;
  readonly routesAsked: readonly RouteAsk[] | null;
  readonly routeEndsTheFlow: boolean;
  readonly chooseRoute: (slug: string, route: StartingChoice) => void;
  readonly chooseAlong: (slug: string, along: HowFarAlong) => void;
  readonly complete: boolean;
  readonly finish: () => void;
}

function plantedCrops(space: GardenSpace): ReadonlyMap<string, CropRecord> {
  const grown = new Map<string, CropRecord>();
  for (const planting of space.plantings) {
    const record = CROP_CATALOGUE[planting.crop_slug];
    if (record !== undefined) grown.set(planting.crop_slug, record);
  }
  return grown;
}

export interface FlowOptions {
  readonly units: UnitPreferences;
  readonly kind: FlowKind;
  readonly carried: CarriedAnswers | null;
  readonly draft?: SetupDraft | null;
  readonly gardenCell: string | null;
  readonly room: FlowRoom;
  readonly onLeave?: () => void;
  readonly onFinished?: () => void;
  readonly onGardenFinished?: (chosen: TimeInvestment, written: boolean) => void;
}

function useStepsReached(kind: FlowKind, route: OnboardingRoute): void {
  const recorded = useRef<Set<number>>(new Set());

  useEffect(() => {
    const step = stepOf(kind, route);
    if (recorded.current.has(step)) return;
    recorded.current.add(step);
    recordAnalytics({ name: 'setting.up.reached', flow: kind, step, steps: totalSteps(kind) });
  }, [kind, route]);
}

function useSavedDraft(state: OnboardingState, units: UnitPreferences): void {
  const { kind, cursor, answers, town, phase } = state;
  const saving = kind === 'first-garden' && phase.kind !== 'working';
  useEffect(() => {
    if (saving) void saveSetupDraft({ cursor, answers, town, units });
  }, [saving, cursor, answers, town, units]);
}

export function useOnboarding(options: FlowOptions): OnboardingHandle {
  const {
    units,
    kind,
    carried,
    draft = null,
    gardenCell,
    room,
    onLeave,
    onFinished,
    onGardenFinished,
  } = options;
  const [state, dispatch] = useReducer(reduce, startFor(kind, carried, draft));
  const writing = useRef(false);
  const clock = useClock();
  const store = useSeasonStoreIfAny();
  useStepsReached(state.kind, state.cursor.route);
  useSavedDraft(state, units);

  const finder = placeFinder(
    {
      working: (on) => {
        dispatch({ type: 'working', on });
      },
      failed: (message, cause) => {
        dispatch({ type: 'failed', message, cause });
      },
      found: (place) => {
        dispatch({ type: 'answer', patch: { place } });
        dispatch({ type: 'matches', matches: [], unmatched: null });
      },
      matched: (matches, unmatched) => {
        dispatch({ type: 'matches', matches, unmatched });
      },
    },
    clock,
  );

  const suggestion = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wanted = useRef<string | null>(null);
  const cancelSuggestion = (): void => {
    if (suggestion.current !== null) clearTimeout(suggestion.current);
    suggestion.current = null;
    wanted.current = null;
  };
  useEffect(() => cancelSuggestion, []);
  const suggestLater = (town: string): void => {
    cancelSuggestion();
    const asked = town.trim();
    if (asked.length < SEARCH_FROM) return;
    wanted.current = asked;
    suggestion.current = setTimeout(() => {
      suggestion.current = null;
      void finder.suggest(asked, () => wanted.current === asked);
    }, SEARCH_AFTER_MS);
  };

  const plans = plansFor(state.answers, units, room.containers);
  const takenNames = store?.season?.spaces.map((space) => space.name) ?? [];

  const builtSpace = (answers: CompletedAnswers, at: Date): GardenSpace | null => {
    try {
      return spaceFrom({
        id: `space-${String(at.getTime())}`,
        answers,
        plans,
        units,
        takenNames,
        plannedOn: formatIsoDate(at),
        catalogue: CROP_CATALOGUE,
      });
    } catch {
      return null;
    }
  };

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
      timeInvestment: answers.timeInvestment,
      today: deviceDateOf(at),
    });
    if (store === null) throw new Error('A garden cannot be planted before an account holds it.');
    store.plant(wireOf({ spaces: [space], crops: grown, planned: season }));
  };

  const addAnotherSpace = async (
    space: GardenSpace,
    answers: CompletedAnswers,
    at: Date,
  ): Promise<void> => {
    const forecast = await forecastFor(answers.place.location, at);
    if (store === null) throw new Error('A space cannot be added before an account holds it.');
    store.addSpace({ space, crops: plantedCrops(space), forecast, today: deviceDateOf(at) });
    onFinished?.();
  };

  const measuredCell = async (answers: CompletedAnswers): Promise<ClimateCell | null> =>
    state.kind === 'another-space'
      ? await readMeasuredCell(answers.place.climate.cell_key)
      : answers.place.climate;

  const handOver = async (
    space: GardenSpace,
    answers: CompletedAnswers,
  ): Promise<GardenWriteOutcome> => {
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
      timeInvestment: answers.timeInvestment,
      firstGarden: state.kind === 'first-garden',
    });
  };

  const writeFailed = (): void => {
    writing.current = false;
    dispatch({ type: 'failed', message: COULD_NOT_FINISH, cause: 'other' });
  };

  const finishWith = async (space: GardenSpace, answers: CompletedAnswers): Promise<void> => {
    const outcome = await finishGarden({
      plant: async () =>
        state.kind === 'another-space'
          ? addAnotherSpace(space, answers, clock)
          : plantFirstGarden(space, answers, clock),
      publish: async () =>
        mintOneAtATime(async () => {
          const written = await handOver(space, answers);
          const minted = mintedIn(written);
          if (minted !== null) await rememberSpace(space.id, minted);
          return written;
        }),
    });
    if (outcome.kind === 'failed') {
      logFailure(GARDEN_NOT_PLANNED, outcome.reason);
      writeFailed();
      return;
    }
    onGardenFinished?.(answers.timeInvestment, outcome.write.kind === 'written');
    if (state.kind === 'first-garden') await clearSetupDraft();
    recordAnalytics({ name: 'setting.up.finished', flow: state.kind });
  };

  const finish = async (): Promise<void> => {
    const { answers } = state;
    if (writing.current || !isComplete(answers, plans)) return;
    writing.current = true;
    dispatch({ type: 'working', on: { kind: 'other' } });
    const space = builtSpace(answers, clock);
    if (space === null) writeFailed();
    else await finishWith(space, answers);
  };

  return {
    state,
    catalogue: CATALOGUE,
    plans,
    defaultName: spaceLabelForPlans(plans, state.answers.exposure, takenNames),
    editContainer: (key, edit) => {
      dispatch({ type: 'container', key, edit });
    },
    backToThePlants: () => {
      dispatch({ type: 'go', cursor: SHORTLIST_CURSOR });
    },
    hasWayBack: backFrom(state.cursor, state.answers, state.kind) !== null || onLeave !== undefined,
    back: () => {
      if (backFrom(state.cursor, state.answers, state.kind) === null) onLeave?.();
      dispatch({ type: 'back' });
    },
    answer: (patch) => {
      dispatch({ type: 'answer', patch });
    },
    choose: (patch) => {
      dispatch({ type: 'choose', patch, from: state.cursor });
    },
    answered: answeredAt(state.cursor, state.answers, state.kind, plans),
    next: () => {
      dispatch({ type: 'next' });
    },
    useMyLocation: () => {
      cancelSuggestion();
      void finder.useMyLocation();
    },
    typeATown: () => {
      dispatch({ type: 'go', cursor: PLACE_CURSOR });
    },
    changePlace: () => {
      cancelSuggestion();
      dispatch({ type: 'answer', patch: { place: null } });
      dispatch({ type: 'town', town: '' });
    },
    seeEverything: () => {
      dispatch({ type: 'go', cursor: CATALOGUE_CURSOR });
    },
    setTown: (town) => {
      dispatch({ type: 'town', town });
      suggestLater(town);
    },
    findTown: () => {
      cancelSuggestion();
      const asked = state.town.trim();
      if (asked.length < SEARCH_FROM) return;
      void finder.findTown(asked);
    },
    takeMatch: (place) => {
      cancelSuggestion();
      void finder.takeMatch(place);
    },
    room,
    toggle: (slug) => {
      if (refusesPick(state.answers.picks, slug, room.plantings)) return;
      dispatch({ type: 'toggle', slug, at: clock });
    },
    chooseGoal: (purpose) => {
      if (purposeOf(state.answers) === purpose) return;
      dispatch({ type: 'answer', patch: { purpose, picks: [], routes: [] } });
    },
    pickOnly: (slugs) => {
      const left = room.plantings;
      dispatch({
        type: 'pickOnly',
        slugs: left === null ? slugs : slugs.slice(0, Math.max(left, 0)),
        at: clock,
      });
    },
    grow: (asked) => {
      if (refusesGrowAnyway(asked.struggle)) return 'no_route';
      const slug = asked.crop.slug;
      if (refusesPick(state.answers.picks, slug, room.plantings)) return 'no_room';
      dispatch({ type: 'grow', slug, at: clock });
      return 'picked';
    },
    routesAsked: askedNow(state, clock),
    routeEndsTheFlow: endsTheFlow(state),
    chooseRoute: (slug, route) => {
      dispatch({ type: 'routes', change: (held) => routeChosen(held, slug, route) });
    },
    chooseAlong: (slug, along) => {
      dispatch({ type: 'routes', change: (held) => alongChosen(held, slug, along) });
    },
    complete: isComplete(state.answers, plans),
    finish: () => {
      void finish();
    },
  };
}

function endsTheFlow(state: OnboardingState): boolean {
  return nextAfter(state.cursor, state.answers, state.kind) === null;
}

function writingTheGarden(state: OnboardingState): boolean {
  return state.phase.kind === 'working' && endsTheFlow(state);
}

function askedNow(state: OnboardingState, at: Date): readonly RouteAsk[] | null {
  if (state.cursor.route !== 'Route') return null;
  const judgement = judgementFrom(state.answers, at);
  if (judgement === null) return null;
  return routeAsks(state.answers.routes, CATALOGUE, judgement);
}
