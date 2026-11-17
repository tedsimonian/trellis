import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import { useEffect, useRef, type RefObject } from 'react';

import { SENSOR_DAYS_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import type { WireSeededSeason } from '../model/wire-season';
import { withSensorDaysPlanned } from './season-folds';
import {
  NO_STORED_SENSOR_DAYS,
  newerSensorDays,
  sameSensorDays,
  sensorDaysFrom,
  sensorDaysMovedOn,
  sensorDaysMovePlan,
  sensorDaysAfterMove,
} from './sensor-days';

type Update = (fold: (current: WireSeededSeason) => WireSeededSeason | null) => void;

export interface SensorDaysHandle {
  readonly storedSensorDays: readonly SensorRainDay[];
  readonly sensorDays: RefObject<readonly SensorRainDay[]>;
  readonly forgetSensorDays: (today: CalendarDay) => void;
  readonly receiveSensorDays: (
    days: readonly SensorRainDay[],
    today: CalendarDay,
    awaySince: CalendarDay | null,
  ) => void;
}

export function useSensorDays(
  update: Update,
  answered: RefObject<ReadonlySet<string>>,
): SensorDaysHandle {
  const [stored, changeStored] = useStoredOnPhone(
    SENSOR_DAYS_KEY,
    sensorDaysFrom,
    NO_STORED_SENSOR_DAYS,
    newerSensorDays,
  );
  const latestStored = useRef(stored);
  const sensorDays = useRef(stored.days);
  useEffect(() => {
    latestStored.current = stored;
    sensorDays.current = stored.days;
  }, [stored]);

  const receiveSensorDays: SensorDaysHandle['receiveSensorDays'] = (read, today, awaySince) => {
    const days = sensorDaysAfterMove(latestStored.current, read);
    const movesPlan = sensorDaysMovePlan(sensorDays.current, days);
    if (!sameSensorDays(sensorDays.current, days)) {
      const next = { movedOn: latestStored.current.movedOn, days };
      latestStored.current = next;
      sensorDays.current = days;
      changeStored(() => next);
    }
    if (!movesPlan) return;
    update((current) => withSensorDaysPlanned(current, today, awaySince, answered.current, days));
  };

  const forgetSensorDays = (today: CalendarDay): void => {
    const moved = sensorDaysMovedOn(today);
    latestStored.current = moved;
    sensorDays.current = moved.days;
    changeStored(() => moved);
  };

  return { storedSensorDays: stored.days, sensorDays, forgetSensorDays, receiveSensorDays };
}
