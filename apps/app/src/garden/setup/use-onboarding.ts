import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Location as GardenLocation, TimeInvestment, UnitPreferences } from '@trellis/domain';
import { useEffect, useReducer, useRef } from 'react';

import { recordAnalytics } from '../../analytics/use-analytics';
import { refusesPick, type FlowRoom } from '../../entitlement/caps';
import { useClock } from '../../device/use-clock';
import {
  purposeOf,
  type ContainerEdit,
  type ContainerPlan,
  type HowFarAlong,
  type OnboardingAnswers,
  type PurposeAnswer,
} from '../../model/onboarding-answers';
import type { FlowKind, OnboardingRoute } from '../../model/steps';
import { stepOf, totalSteps } from '../../model/steps';
import { useSeasonStoreIfAny } from '../../store/season';
import { CATALOGUE_CROPS } from '../shortlist/catalogue';
import { pickOutcome, type GrowOutcome, type GrowRequest } from '../shortlist/grow-anyway';
import { plansFor } from '../shortlist/recommend';
import { isComplete, spaceLabelForPlans } from './space-from-answers';
import type { CarriedAnswers } from './carry-over';
import {
  answeredAt,
  backFrom,
  CATALOGUE_CURSOR,
  PLACE_CURSOR,
  SHORTLIST_CURSOR,
} from './onboarding-flow';
import {
  endsTheFlow,
  onboardingStart,
  reduceOnboarding,
  routesAskedAt,
  type OnboardingState,
} from './onboarding-reducer';
import { saveSetupDraft } from './setup-draft-store';
import type { SetupDraft } from './setup-draft';
import { alongChosen, routeChosen, type RouteAsk, type StartingChoice } from './starting-route';
import { useFinishSetup } from './use-finish-setup';
import { usePlaceSearch } from './use-place-search';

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
  const { units, kind, carried, draft = null, gardenCell, room, onLeave } = options;
  const [state, dispatch] = useReducer(reduceOnboarding, onboardingStart(kind, carried, draft));
  const clock = useClock();
  const takenNames = useSeasonStoreIfAny()?.season?.spaces.map((space) => space.name) ?? [];
  useStepsReached(state.kind, state.cursor.route);
  useSavedDraft(state, units);
  const placeSearch = usePlaceSearch({
    town: state.town,
    dispatch,
    onFound: (place) => {
      dispatch({ type: 'answer', patch: { place } });
      dispatch({ type: 'matches', matches: [], unmatched: null });
    },
  });
  const plans = plansFor(state.answers, units, room.containers);
  const finish = useFinishSetup({
    kind: state.kind,
    answers: state.answers,
    plans,
    units,
    gardenCell,
    dispatch,
    onFinished: options.onFinished,
    onGardenFinished: options.onGardenFinished,
  });

  return {
    state,
    catalogue: CATALOGUE_CROPS,
    plans,
    defaultName: spaceLabelForPlans(plans, takenNames, state.answers.exposure),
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
    ...placeSearch,
    typeATown: () => {
      dispatch({ type: 'go', cursor: PLACE_CURSOR });
    },
    changePlace: () => {
      dispatch({ type: 'answer', patch: { place: null } });
      placeSearch.setTown('');
    },
    seeEverything: () => {
      dispatch({ type: 'go', cursor: CATALOGUE_CURSOR });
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
      const outcome = pickOutcome(asked, state.answers.picks, room.plantings);
      if (outcome === 'picked') dispatch({ type: 'grow', slug: asked.crop.slug, at: clock });
      return outcome;
    },
    routesAsked: routesAskedAt(state, clock),
    routeEndsTheFlow: endsTheFlow(state),
    chooseRoute: (slug, route) => {
      dispatch({ type: 'routes', change: (current) => routeChosen(current, slug, route) });
    },
    chooseAlong: (slug, along) => {
      dispatch({ type: 'routes', change: (current) => alongChosen(current, slug, along) });
    },
    complete: isComplete(state.answers, plans),
    finish,
  };
}
