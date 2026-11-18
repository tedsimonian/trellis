import type { Location as GardenLocation } from '@trellis/domain';

import type { PlaceFailureCause, PlacePhase, WorkingOn } from './place-phase';

export const SEARCH_FROM = 2;

export interface PlaceQuestionState {
  readonly phase: PlacePhase;
  readonly town: string;
  readonly matches: readonly GardenLocation[];
  readonly unmatched: string | null;
}

export interface PlaceSearchHandle {
  readonly state: PlaceQuestionState;
  readonly useMyLocation: () => void;
  readonly setTown: (town: string) => void;
  readonly findTown: () => void;
  readonly takeMatch: (place: GardenLocation) => void;
}

export const NO_PLACE_SEARCH: PlaceQuestionState = {
  phase: { kind: 'asking' },
  town: '',
  matches: [],
  unmatched: null,
};

export type PlaceSearchAction =
  | { readonly type: 'working'; readonly on: WorkingOn }
  | { readonly type: 'failed'; readonly message: string; readonly cause: PlaceFailureCause }
  | {
      readonly type: 'matches';
      readonly matches: readonly GardenLocation[];
      readonly unmatched: string | null;
    }
  | { readonly type: 'town'; readonly town: string };

type PlaceLookupAction = Exclude<PlaceSearchAction, { type: 'town' }>;

function afterLookup(action: PlaceLookupAction): Partial<Omit<PlaceQuestionState, 'town'>> {
  switch (action.type) {
    case 'working':
      return { phase: { kind: 'working', on: action.on } };
    case 'failed':
      return { phase: { kind: 'failed', message: action.message, cause: action.cause } };
    case 'matches':
      return { matches: action.matches, unmatched: action.unmatched, phase: { kind: 'asking' } };
  }
}

function afterTyping(
  state: PlaceQuestionState,
  town: string,
): Pick<PlaceQuestionState, 'town' | 'matches' | 'unmatched'> {
  return { town, unmatched: null, matches: town.trim().length < SEARCH_FROM ? [] : state.matches };
}

/**
 * Folds one place-search step into any state that holds the place question. Typing a town leaves
 * the phase as it was.
 */
export function reducePlaceSearch<State extends PlaceQuestionState>(
  state: State,
  action: PlaceSearchAction,
): State {
  const changed = action.type === 'town' ? afterTyping(state, action.town) : afterLookup(action);
  return { ...state, ...changed };
}

export function placeKey(place: GardenLocation): string {
  return `${place.label}-${String(place.latitude)}-${String(place.longitude)}`;
}
