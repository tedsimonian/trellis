import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import { useEffect, useRef, type RefObject } from 'react';

import { SENSOR_DAYS_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import type { WireSeededSeason } from '../model/wire-season';
import { withSensorDaysPlanned } from './season-folds';
import {
  NO_HELD_SENSOR_DAYS,
  newerSensorDays,
  sameSensorDays,
  sensorDaysFrom,
  sensorDaysMovedOn,
  sensorDaysMovePlan,
  sensorDaysAfterMove,
} from './sensor-days';

type Update = (fold: (current: WireSeededSeason) => WireSeededSeason | null) => void;

export interface SensorDaysHeld {
  readonly heldSensorDays: readonly SensorRainDay[];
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
): SensorDaysHeld {
  const [held, changeHeld] = useStoredOnPhone(
    SENSOR_DAYS_KEY,
    sensorDaysFrom,
    NO_HELD_SENSOR_DAYS,
    newerSensorDays,
  );
  const heldNow = useRef(held);
  const sensorDays = useRef(held.days);
  useEffect(() => {
    heldNow.current = held;
    sensorDays.current = held.days;
  }, [held]);

  const receiveSensorDays: SensorDaysHeld['receiveSensorDays'] = (read, today, awaySince) => {
    const days = sensorDaysAfterMove(heldNow.current, read);
    const movesPlan = sensorDaysMovePlan(sensorDays.current, days);
    if (!sameSensorDays(sensorDays.current, days)) {
      const next = { movedOn: heldNow.current.movedOn, days };
      heldNow.current = next;
      sensorDays.current = days;
      changeHeld(() => next);
    }
    if (!movesPlan) return;
    update((current) => withSensorDaysPlanned(current, today, awaySince, answered.current, days));
  };

  const forgetSensorDays = (today: CalendarDay): void => {
    const moved = sensorDaysMovedOn(today);
    heldNow.current = moved;
    sensorDays.current = moved.days;
    changeHeld(() => moved);
  };

  return { heldSensorDays: held.days, sensorDays, forgetSensorDays, receiveSensorDays };
}
