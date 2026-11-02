import type { Location as GardenLocation } from '@trellis/domain';

import type { PlaceFailureCause, WorkingOn } from '../garden/place-finder';
import type { PlacePhase } from '../garden/use-onboarding';

import type { AccountCity } from './city';

export type ChangeCityStep = 'live' | 'town' | 'found' | 'move';

export interface ChangeCityState {
  readonly step: ChangeCityStep;
  readonly phase: PlacePhase;
  readonly town: string;
  readonly matches: readonly GardenLocation[];
  readonly unmatched: string | null;
  readonly found: AccountCity | null;
}

export const NO_CHANGE: ChangeCityState = {
  step: 'live',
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
  | { readonly type: 'askToMove' }
  | { readonly type: 'typeATown' }
  | { readonly type: 'setTown'; readonly town: string }
  | { readonly type: 'back' };

export function backFromStep(step: ChangeCityStep): ChangeCityStep | null {
  if (step === 'live') return null;
  return step === 'move' ? 'found' : 'live';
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
        step: 'town',
      };
    case 'found':
      return {
        ...state,
        phase: { kind: 'asking' },
        matches: [],
        found: action.city,
        step: 'found',
      };
    case 'askToMove':
      return { ...state, phase: { kind: 'asking' }, step: 'move' };
    case 'typeATown':
      return { ...state, phase: { kind: 'asking' }, step: 'town' };
    case 'setTown':
      return { ...state, town: action.town, unmatched: null };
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
    found: behind === 'found' ? state.found : null,
  };
}
