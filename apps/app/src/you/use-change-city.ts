import { guardFrostDates } from '@trellis/climate/pure';
import type { CalendarDay } from '@trellis/domain';
import { useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import type { MovedGarden } from '../store/season-folds';

import type { PlaceSearchHandle } from '../garden/setup/place-question';
import { usePlaceSearch } from '../garden/setup/use-place-search';
import { deviceDateOf } from '../model/calendar';
import type { FoundPlace } from '../model/onboarding-answers';
import { forecastFor } from '../season/season-for';
import { useClock } from '../device/use-clock';
import type { Sensor } from '../backend/sensors';
import { useSensors } from '../sensors/use-sensors';

import type { AccountCity } from './city';
import {
  NO_CHANGE,
  backFromStep,
  reduceChangeCity,
  type ChangeCityAction,
  type ChangeCityStep,
} from './change-city';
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
  };
}

function sensorsLeft(question: SensorQuestion): readonly Sensor[] {
  return question.sensors.filter((sensor) => !question.coming.has(sensor.id));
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

interface GardenMoveInput {
  readonly found: AccountCity | null;
  readonly question: SensorQuestion;
  readonly dispatch: (action: ChangeCityAction) => void;
  readonly moveGarden: (moved: MovedGarden, left: readonly Sensor[]) => void;
  readonly onLeave: () => void;
}

interface GardenMove {
  readonly start: () => void;
  readonly drop: () => void;
}

/**
 * Moves the garden to the found city once its forecast is read. Back, Keep and leaving the screen
 * drop the attempt, so a forecast that lands after them moves nothing.
 */
function useGardenMove(input: GardenMoveInput): GardenMove {
  const { found, question, dispatch, moveGarden, onLeave } = input;
  const clock = useClock();
  const attemptRef = useMoveAttempt();
  const landsHere = (mine: object): boolean => {
    if (attemptRef.current !== mine) return false;
    attemptRef.current = null;
    return true;
  };
  return {
    start: () => {
      if (!question.sensorsRead || found === null) return;
      const mine = {};
      attemptRef.current = mine;
      dispatch({ type: 'working', on: { kind: 'other' } });
      void forecastFor(found.location, clock).then(
        (forecast) => {
          if (!landsHere(mine)) return;
          moveGarden(movedTo(found, forecast, deviceDateOf(clock)), sensorsLeft(question));
          onLeave();
        },
        () => {
          if (!landsHere(mine)) return;
          const message = couldNotGetWeather(found.location.label);
          dispatch({ type: 'failed', message, cause: 'other' });
        },
      );
    },
    drop: () => {
      attemptRef.current = null;
    },
  };
}

function cityFrom(place: FoundPlace): AccountCity {
  const { cell, warning } = guardFrostDates(place.climate);
  return { location: place.location, climate: cell, climateWarning: warning };
}

export function useChangeCity(
  moveGarden: (moved: MovedGarden, left: readonly Sensor[]) => void,
  onLeave: () => void,
): ChangeCityHandle {
  const [state, dispatch] = useReducer(reduceChangeCity, NO_CHANGE);
  const { phase, town, matches, unmatched, found, step } = state;
  const question = useSensorQuestion();
  const { start, drop } = useGardenMove({ found, question, dispatch, moveGarden, onLeave });
  const placeSearch = usePlaceSearch({
    town,
    dispatch,
    onFound: (place) => {
      dispatch({ type: 'found', city: cityFrom(place) });
    },
  });

  return {
    state: { phase, town, matches, unmatched },
    step,
    ...question,
    found,
    ...placeSearch,
    back: () => {
      drop();
      if (backFromStep(step) === null) onLeave();
      else dispatch({ type: 'back' });
    },
    keep: () => {
      drop();
      onLeave();
    },
    moveGarden: start,
  };
}
