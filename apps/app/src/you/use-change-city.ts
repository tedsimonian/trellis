import { guardFrostDates } from '@trellis/climate/pure';
import { useReducer } from 'react';
import type { MovedBeds } from '../store/season';

import type { PlaceQuestionHandle } from '../garden/place-question';
import { placeFinder } from '../garden/place-finder';
import { deviceDateOf } from '../model/calendar';
import { forecastFor } from '../season/season-for';
import { useClock } from '../device/use-clock';

import type { AccountCity } from './city';
import { NO_CHANGE, backFromStep, reduceChangeCity, type ChangeCityStep } from './change-city';
import { couldNotGetWeather } from './copy';
import type { CityHandle } from './use-city';

export interface ChangeCityHandle extends PlaceQuestionHandle {
  readonly step: ChangeCityStep;
  readonly found: AccountCity | null;
  readonly back: () => void;
  readonly keep: () => void;
  readonly take: () => void;
  readonly moveBeds: () => void;
  readonly keepBeds: () => void;
}

export function useChangeCity(
  city: CityHandle,
  moveBeds: (moved: MovedBeds) => void,
  onLeave: () => void,
): ChangeCityHandle {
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
      dispatch({ type: 'askToMove' });
    },
    keepBeds: () => {
      if (state.found === null) return;
      city.change(state.found);
      onLeave();
    },
    moveBeds: () => {
      const place = state.found;
      if (place === null) return;
      dispatch({ type: 'working' });
      void forecastFor(place.location, clock).then(
        (forecast) => {
          city.change(place);
          moveBeds({
            location: place.location,
            climate: place.climate,
            climateWarning: place.climateWarning,
            forecast,
            today: deviceDateOf(clock),
          });
          onLeave();
        },
        () => {
          dispatch({ type: 'failed', message: couldNotGetWeather(place.location.label) });
        },
      );
    },
  };
}
