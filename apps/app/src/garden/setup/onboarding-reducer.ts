import {
  NO_ANSWERS,
  answersAfter,
  containerEdited,
  greenhouseFrom,
  togglePick,
  withPick,
  type ContainerEdit,
  type OnboardingAnswers,
  type StartingAnswer,
} from '../../model/onboarding-answers';
import type { FlowKind } from '../../model/steps';
import { CATALOGUE_CROPS } from '../shortlist/catalogue';
import type { CarriedAnswers } from './carry-over';
import { backFrom, firstCursor, nextAfter, type Cursor } from './onboarding-flow';
import type { PlacePhase } from './place-phase';
import {
  NO_PLACE_SEARCH,
  reducePlaceSearch,
  type PlaceQuestionState,
  type PlaceSearchAction,
} from './place-question';
import type { SetupDraft } from './setup-draft';
import { routeAsks, routesAfterPicks, type RouteAsk, type RouteJudgement } from './starting-route';

export interface OnboardingState extends PlaceQuestionState {
  readonly kind: FlowKind;
  readonly cursor: Cursor;
  readonly answers: OnboardingAnswers;
}

export function onboardingStart(
  kind: FlowKind,
  carried: CarriedAnswers | null,
  draft: SetupDraft | null,
): OnboardingState {
  if (draft !== null) {
    const { cursor, answers, town } = draft;
    return { ...NO_PLACE_SEARCH, cursor, answers, town, kind };
  }
  return {
    ...NO_PLACE_SEARCH,
    kind,
    cursor: firstCursor(kind),
    answers: carried === null ? NO_ANSWERS : { ...NO_ANSWERS, ...carried },
  };
}

export type OnboardingAction =
  | { readonly type: 'answer'; readonly patch: Partial<OnboardingAnswers> }
  | {
      readonly type: 'choose';
      readonly patch: Partial<OnboardingAnswers>;
      readonly from: Cursor;
    }
  | {
      readonly type: 'routes';
      readonly change: (current: readonly StartingAnswer[]) => readonly StartingAnswer[];
    }
  | { readonly type: 'container'; readonly key: string; readonly edit: ContainerEdit }
  | { readonly type: 'toggle'; readonly slug: string; readonly at: Date }
  | { readonly type: 'grow'; readonly slug: string; readonly at: Date }
  | { readonly type: 'pickOnly'; readonly slugs: readonly string[]; readonly at: Date }
  | { readonly type: 'back' }
  | { readonly type: 'next' }
  | { readonly type: 'go'; readonly cursor: Cursor }
  | PlaceSearchAction;

type Answering = Extract<OnboardingAction, { type: 'answer' | 'choose' }>;

type Editing = Extract<OnboardingAction, { type: 'routes' | 'container' }>;

type Picking = Extract<OnboardingAction, { type: 'toggle' | 'grow' | 'pickOnly' }>;

function frozen(state: OnboardingState, action: OnboardingAction): boolean {
  return action.type !== 'failed' && writingTheGarden(state);
}

export function reduceOnboarding(
  state: OnboardingState,
  action: OnboardingAction,
): OnboardingState {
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
    default:
      return reduceEditing(state, action);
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

function reduceEditing(
  state: OnboardingState,
  action: Exclude<OnboardingAction, Answering>,
): OnboardingState {
  switch (action.type) {
    case 'routes':
      return {
        ...state,
        answers: { ...state.answers, routes: action.change(state.answers.routes) },
      };
    case 'container':
      return {
        ...state,
        answers: {
          ...state.answers,
          containerEdits: containerEdited(state.answers, action.key, action.edit),
        },
      };
    default:
      return reducePicking(state, action);
  }
}

function reducePicking(
  state: OnboardingState,
  action: Exclude<OnboardingAction, Answering | Editing>,
): OnboardingState {
  switch (action.type) {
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
      current: answers.routes,
      picks,
      catalogue: CATALOGUE_CROPS,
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

function moved(state: OnboardingState, to: Cursor | null): OnboardingState {
  return to === null ? state : { ...state, cursor: to, phase: { kind: 'asking' } };
}

function reduceMoving(
  state: OnboardingState,
  action: Exclude<OnboardingAction, Answering | Editing | Picking>,
): OnboardingState {
  switch (action.type) {
    case 'back':
      return moved(state, backFrom(state.cursor, state.answers, state.kind));
    case 'next':
      return moved(state, nextAfter(state.cursor, state.answers, state.kind));
    case 'go':
      return moved(state, action.cursor);
    default:
      return reduceSearching(state, action);
  }
}

function reduceSearching(state: OnboardingState, action: PlaceSearchAction): OnboardingState {
  const searched = reducePlaceSearch(state, action);
  return action.type === 'town' ? { ...searched, phase: withoutFailure(state.phase) } : searched;
}

function withoutFailure(phase: PlacePhase): PlacePhase {
  return phase.kind === 'failed' ? { kind: 'asking' } : phase;
}

export function endsTheFlow(state: OnboardingState): boolean {
  return nextAfter(state.cursor, state.answers, state.kind) === null;
}

function writingTheGarden(state: OnboardingState): boolean {
  return state.phase.kind === 'working' && endsTheFlow(state);
}

export function routesAskedAt(state: OnboardingState, at: Date): readonly RouteAsk[] | null {
  if (state.cursor.route !== 'Route') return null;
  const judgement = judgementFrom(state.answers, at);
  if (judgement === null) return null;
  return routeAsks(state.answers.routes, CATALOGUE_CROPS, judgement);
}
