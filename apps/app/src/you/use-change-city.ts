import { guardFrostDates } from '@trellis/climate/pure';
import { useReducer } from 'react';

import type { PlaceQuestionHandle } from '../onboarding/place-question';
import { placeFinder } from '../onboarding/place-finder';
import { useClock } from '../use-clock';

import type { AccountCity } from './city';
import { NO_CHANGE, backFromStep, reduceChangeCity, type ChangeCityStep } from './change-city';
import type { CityHandle } from './use-city';

/**
 * The flow behind "Change my city", wired to the one place question there is.
 *
 * `onboarding/place-finder.ts` is the half that reaches outside the app, and it
 * is the same one setting up uses, so the permission, the town search and the
 * derivation cannot come to differ between the two. What is this flow's own is
 * where the answer goes, which is the give-back and then one press.
 *
 * **The cell is guarded here, once.** `climateFor` answers what the archive
 * said, and a season is planned against what the terrain guard made of it; the
 * guard runs where a cell is read and is not idempotent, so it runs exactly here
 * and the give-back and the stored city are the same reading.
 *
 * **Nothing is stored until the gardener presses the filled control.** Walking
 * the question, finding a city and reading the give-back all change nothing at
 * all, which is what lets the screen carry no confirmation.
 */

/** Everything the change-city screens read and press. */
export interface ChangeCityHandle extends PlaceQuestionHandle {
  /** Which of the flow's three screens is up. */
  readonly step: ChangeCityStep;
  /** The city they found, with its cell already guarded, or null. */
  readonly found: AccountCity | null;
  /** The way back, which leaves the flow from its first screen. */
  readonly back: () => void;
  /** Leaves everything exactly as it was, which is the give-back's quiet control. */
  readonly keep: () => void;
  /** Takes the new city, which is the whole of the change. */
  readonly take: () => void;
}

/**
 * The flow.
 *
 * @param city - The store the change is written to.
 * @param onLeave - The way off the flow, which is where the gardener came from.
 * @returns Everything the screens read and every handler they call.
 */
export function useChangeCity(city: CityHandle, onLeave: () => void): ChangeCityHandle {
  const [state, dispatch] = useReducer(reduceChangeCity, NO_CHANGE);
  const clock = useClock();

  const finder = placeFinder(
    {
      working: () => {
        dispatch({ type: 'working' });
      },
      failed: (message) => {
        dispatch({ type: 'failed', message });
      },
      found: (place) => {
        const { cell, warning } = guardFrostDates(place.climate);
        dispatch({
          type: 'found',
          city: { location: place.location, climate: cell, climateWarning: warning },
        });
      },
      matched: (matches) => {
        dispatch({ type: 'matches', matches });
      },
    },
    clock,
  );

  return {
    state: { phase: state.phase, town: state.town, matches: state.matches },
    step: state.step,
    found: state.found,
    useMyLocation: () => {
      void finder.useMyLocation();
    },
    typeATown: () => {
      dispatch({ type: 'typeATown' });
    },
    setTown: (town) => {
      dispatch({ type: 'setTown', town });
    },
    findTown: () => {
      void finder.findTown(state.town);
    },
    takeMatch: (place) => {
      void finder.takeMatch(place);
    },
    back: () => {
      if (backFromStep(state.step) === null) {
        onLeave();
        return;
      }
      dispatch({ type: 'back' });
    },
    keep: onLeave,
    take: () => {
      if (state.found === null) return;
      city.change(state.found);
      onLeave();
    },
  };
}
