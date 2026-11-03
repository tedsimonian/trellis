import type { Location as GardenLocation } from '@trellis/domain';

import type { PlaceFailureCause, WorkingOn } from '../garden/setup/place-phase';
import type { PlacePhase } from '../garden/setup/place-phase';

import { SEARCH_FROM } from '../garden/setup/use-place-suggestions';

import type { AccountCity } from './city';

export type ChangeCityStep = 'place' | 'move';

export interface ChangeCityState {
  readonly step: ChangeCityStep;
  readonly phase: PlacePhase;
  readonly town: string;
  readonly matches: readonly GardenLocation[];
  readonly unmatched: string | null;
  readonly found: AccountCity | null;
}

export const NO_CHANGE: ChangeCityState = {
  step: 'place',
  phase: { kind: 'asking' },
  town: '',
  matches: [],
  unmatched: null,
  found: null,
};

export type ChangeCityAction =
  | { readonly type: 'working'; readonly on: WorkingOn }
  | { readonly type: 'failed'; readonly message: string; readonly cause: PlaceFailureCause }
  | {
      readonly type: 'matches';
      readonly matches: readonly GardenLocation[];
      readonly unmatched: string | null;
    }
  | { readonly type: 'found'; readonly city: AccountCity }
  | { readonly type: 'setTown'; readonly town: string }
  | { readonly type: 'back' };

export function backFromStep(step: ChangeCityStep): ChangeCityStep | null {
  return step === 'move' ? 'place' : null;
}

export function reduceChangeCity(
  state: ChangeCityState,
  action: ChangeCityAction,
): ChangeCityState {
  switch (action.type) {
    case 'working':
      return { ...state, phase: { kind: 'working', on: action.on } };
    case 'failed':
      return { ...state, phase: { kind: 'failed', message: action.message, cause: action.cause } };
    case 'matches':
      return {
        ...state,
        phase: { kind: 'asking' },
        matches: action.matches,
        unmatched: action.unmatched,
      };
    case 'found':
      return {
        ...state,
        phase: { kind: 'asking' },
        found: action.city,
        step: 'move',
      };
    case 'setTown':
      return withTown(state, action.town);
    case 'back':
      return backOneStep(state);
  }
}

function backOneStep(state: ChangeCityState): ChangeCityState {
  const behind = backFromStep(state.step);
  if (behind === null) return state;
  return {
    ...state,
    phase: { kind: 'asking' },
    step: behind,
    found: null,
  };
}

function withTown(state: ChangeCityState, town: string): ChangeCityState {
  return {
    ...state,
    town,
    unmatched: null,
    matches: town.trim().length < SEARCH_FROM ? [] : state.matches,
  };
}
