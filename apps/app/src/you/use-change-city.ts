import { guardFrostDates } from '@trellis/climate/pure';
import type { CalendarDay } from '@trellis/domain';
import { useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import type { MovedGarden } from '../store/season-folds';

import type { PlaceSearchHandle } from '../garden/setup/place-question';
import { placeFinder } from '../garden/setup/place-finder';
import { SEARCH_FROM, usePlaceSuggestions } from '../garden/setup/use-place-suggestions';
import { deviceDateOf } from '../model/calendar';
import { forecastFor } from '../season/season-for';
import { useClock } from '../device/use-clock';
import type { Sensor } from '../sensors/sensor';
import { useSensors } from '../sensors/use-sensors';

import type { AccountCity } from './city';
import { NO_CHANGE, backFromStep, reduceChangeCity, type ChangeCityStep } from './change-city';
import { couldNotGetWeather } from './copy';

export interface ChangeCityHandle extends PlaceSearchHandle {
  readonly step: ChangeCityStep;
  readonly found: AccountCity | null;
  readonly back: () => void;
  readonly keep: () => void;
  readonly moveGarden: () => void;
  readonly sensors: readonly Sensor[];
  readonly sensorsRead: boolean;
  readonly sensorsFailed: boolean;
  readonly readSensorsAgain: () => void;
  readonly coming: ReadonlySet<string>;
  readonly toggleSensor: (sensorId: string) => void;
}

interface SensorQuestion {
  readonly sensors: readonly Sensor[];
  readonly sensorsRead: boolean;
  readonly sensorsFailed: boolean;
  readonly readSensorsAgain: () => void;
  readonly coming: ReadonlySet<string>;
  readonly toggleSensor: (sensorId: string) => void;
  readonly left: () => readonly Sensor[];
}

function useSensorQuestion(): SensorQuestion {
  const { sensors, ready, loadFailed, refresh } = useSensors();
  const [coming, setComing] = useState<ReadonlySet<string>>(new Set());
  useEffect(refresh, [refresh]);
  return {
    sensors,
    sensorsRead: ready,
    sensorsFailed: loadFailed && !ready,
    readSensorsAgain: refresh,
    coming,
    toggleSensor: (sensorId) => {
      setComing((current) => {
        const next = new Set(current);
        if (!next.delete(sensorId)) next.add(sensorId);
        return next;
      });
    },
    left: () => sensors.filter((sensor) => !coming.has(sensor.id)),
  };
}

function movable(found: AccountCity | null, sensorsRead: boolean): AccountCity | null {
  return sensorsRead ? found : null;
}

function movedTo(
  place: AccountCity,
  forecast: MovedGarden['forecast'],
  today: CalendarDay,
): MovedGarden {
  return {
    location: place.location,
    climate: place.climate,
    climateWarning: place.climateWarning,
    forecast,
    today,
  };
}

function useMoveAttempt(): RefObject<object | null> {
  const move = useRef<object | null>(null);
  useEffect(
    () => () => {
      move.current = null;
    },
    [],
  );
  return move;
}

export function useChangeCity(
  moveGarden: (moved: MovedGarden, left: readonly Sensor[]) => void,
  onLeave: () => void,
): ChangeCityHandle {
  const [state, dispatch] = useReducer(reduceChangeCity, NO_CHANGE);
  const clock = useClock();
  const { left, ...question } = useSensorQuestion();
  const moveRef = useMoveAttempt();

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

  const { suggestLater, cancelSuggestion } = usePlaceSuggestions(finder);

  return {
    state: {
      phase: state.phase,
      town: state.town,
      matches: state.matches,
      unmatched: state.unmatched,
    },
    step: state.step,
    ...question,
    found: state.found,
    useMyLocation: () => {
      cancelSuggestion();
      void finder.useMyLocation();
    },
    setTown: (town) => {
      dispatch({ type: 'setTown', town });
      suggestLater(town);
    },
    findTown: () => {
      cancelSuggestion();
      const asked = state.town.trim();
      if (asked.length < SEARCH_FROM) return;
      void finder.findTown(asked);
    },
    takeMatch: (place) => {
      cancelSuggestion();
      void finder.takeMatch(place);
    },
    back: () => {
      moveRef.current = null;
      if (backFromStep(state.step) === null) {
        onLeave();
        return;
      }
      dispatch({ type: 'back' });
    },
    keep: () => {
      moveRef.current = null;
      onLeave();
    },
    moveGarden: () => {
      const place = movable(state.found, question.sensorsRead);
      if (place === null) return;
      const attempt = {};
      moveRef.current = attempt;
      dispatch({ type: 'working', on: { kind: 'other' } });
      void forecastFor(place.location, clock).then(
        (forecast) => {
          if (moveRef.current !== attempt) return;
          moveRef.current = null;
          moveGarden(movedTo(place, forecast, deviceDateOf(clock)), left());
          onLeave();
        },
        () => {
          if (moveRef.current !== attempt) return;
          moveRef.current = null;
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
