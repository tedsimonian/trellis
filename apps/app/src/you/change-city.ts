import {
  NO_PLACE_SEARCH,
  reducePlaceSearch,
  type PlaceQuestionState,
  type PlaceSearchAction,
} from '../garden/setup/place-question';

import type { AccountCity } from './city';

export type ChangeCityStep = 'place' | 'move';

export interface ChangeCityState extends PlaceQuestionState {
  readonly step: ChangeCityStep;
  readonly found: AccountCity | null;
}

export const NO_CHANGE: ChangeCityState = { ...NO_PLACE_SEARCH, step: 'place', found: null };

export type ChangeCityAction =
  | PlaceSearchAction
  | { readonly type: 'found'; readonly city: AccountCity }
  | { readonly type: 'back' };

export function backFromStep(step: ChangeCityStep): ChangeCityStep | null {
  return step === 'move' ? 'place' : null;
}

export function reduceChangeCity(
  state: ChangeCityState,
  action: ChangeCityAction,
): ChangeCityState {
  switch (action.type) {
    case 'found':
      return {
        ...state,
        phase: { kind: 'asking' },
        found: action.city,
        step: 'move',
      };
    case 'back':
      return backOneStep(state);
    default:
      return reducePlaceSearch(state, action);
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
