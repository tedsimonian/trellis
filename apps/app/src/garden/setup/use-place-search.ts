import { useClock } from '../../device/use-clock';
import type { FoundPlace } from '../../model/onboarding-answers';
import { placeFinder } from './place-finder';
import { SEARCH_FROM, type PlaceSearchAction, type PlaceSearchHandle } from './place-question';
import { usePlaceSuggestions } from './use-place-suggestions';

export type PlaceSearchActions = Omit<PlaceSearchHandle, 'state'>;

export interface PlaceSearchInput {
  readonly town: string;
  readonly dispatch: (action: PlaceSearchAction) => void;
  readonly onFound: (place: FoundPlace) => void;
}

export function usePlaceSearch({ town, dispatch, onFound }: PlaceSearchInput): PlaceSearchActions {
  const clock = useClock();
  const finder = placeFinder(
    {
      working: (on) => {
        dispatch({ type: 'working', on });
      },
      failed: (message, cause) => {
        dispatch({ type: 'failed', message, cause });
      },
      found: onFound,
      matched: (matches, unmatched) => {
        dispatch({ type: 'matches', matches, unmatched });
      },
    },
    clock,
  );
  const { suggestLater, cancelSuggestion } = usePlaceSuggestions(finder);
  return {
    useMyLocation: () => {
      cancelSuggestion();
      void finder.useMyLocation();
    },
    setTown: (typed) => {
      dispatch({ type: 'town', town: typed });
      suggestLater(typed);
    },
    findTown: () => {
      cancelSuggestion();
      const asked = town.trim();
      if (asked.length < SEARCH_FROM) return;
      void finder.findTown(asked);
    },
    takeMatch: (place) => {
      cancelSuggestion();
      void finder.takeMatch(place);
    },
  };
}
