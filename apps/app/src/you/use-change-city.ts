import { guardFrostDates } from '@trellis/climate/pure';
import { useEffect, useReducer, useRef } from 'react';
import type { MovedBeds } from '../store/season';

import type { PlaceQuestionHandle } from '../garden/place-question';
import { placeFinder } from '../garden/place-finder';
import { deviceDateOf } from '../model/calendar';
import { forecastFor } from '../season/season-for';
import { useClock } from '../device/use-clock';

import type { AccountCity } from './city';
import { NO_CHANGE, backFromStep, reduceChangeCity, type ChangeCityStep } from './change-city';
import { couldNotGetWeather } from './copy';

export interface ChangeCityHandle extends PlaceQuestionHandle {
  readonly step: ChangeCityStep;
  readonly found: AccountCity | null;
  readonly back: () => void;
  readonly keep: () => void;
  readonly take: () => void;
  readonly moveBeds: () => void;
}

export function useChangeCity(
  moveBeds: (moved: MovedBeds) => void,
  onLeave: () => void,
): ChangeCityHandle {
  const [state, dispatch] = useReducer(reduceChangeCity, NO_CHANGE);
  const clock = useClock();
  const move = useRef<object | null>(null);
  useEffect(
    () => () => {
      move.current = null;
    },
    [],
  );

  const finder = placeFinder(
    {
      working: (on) => {
        dispatch({ type: 'working', on });
      },
      failed: (message, cause) => {
        dispatch({ type: 'failed', message, cause });
      },
      found: (place) => {
        const { cell, warning } = guardFrostDates(place.climate);
        dispatch({
          type: 'found',
          city: { location: place.location, climate: cell, climateWarning: warning },
        });
      },
      matched: (matches, unmatched) => {
        dispatch({ type: 'matches', matches, unmatched });
      },
    },
    clock,
  );

  return {
    state: {
      phase: state.phase,
      town: state.town,
      matches: state.matches,
      unmatched: state.unmatched,
    },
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
      move.current = null;
      if (backFromStep(state.step) === null) {
        onLeave();
        return;
      }
      dispatch({ type: 'back' });
    },
    keep: () => {
      move.current = null;
      onLeave();
    },
    take: () => {
      if (state.found === null) return;
      dispatch({ type: 'askToMove' });
    },
    moveBeds: () => {
      const place = state.found;
      if (place === null) return;
      const attempt = {};
      move.current = attempt;
      dispatch({ type: 'working', on: { kind: 'other' } });
      void forecastFor(place.location, clock).then(
        (forecast) => {
          if (move.current !== attempt) return;
          move.current = null;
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
          if (move.current !== attempt) return;
          move.current = null;
          dispatch({
            type: 'failed',
            message: couldNotGetWeather(place.location.label),
            cause: 'other',
          });
        },
      );
    },
  };
}
