import type { CalendarDay, SensorRainDay } from '@trellis/domain';
import { useEffect, useRef, type RefObject } from 'react';

import { SENSOR_DAYS_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import type { WireSeededSeason } from '../model/wire-season';
import { withSensorDaysPlanned } from './season-folds';
import {
  NO_SENSOR_DAYS,
  newerSensorDays,
  sameSensorDays,
  sensorDaysFrom,
  sensorDaysMovePlan,
} from './sensor-days';

type Update = (fold: (current: WireSeededSeason) => WireSeededSeason | null) => void;

export interface SensorDaysHeld {
  readonly heldSensorDays: readonly SensorRainDay[];
  readonly sensorDays: RefObject<readonly SensorRainDay[]>;
  readonly forgetSensorDays: () => void;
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
  const [heldSensorDays, changeSensorDays] = useStoredOnPhone(
    SENSOR_DAYS_KEY,
    sensorDaysFrom,
    NO_SENSOR_DAYS,
    newerSensorDays,
  );
  const sensorDays = useRef(heldSensorDays);
  useEffect(() => {
    sensorDays.current = heldSensorDays;
  }, [heldSensorDays]);

  const receiveSensorDays: SensorDaysHeld['receiveSensorDays'] = (days, today, awaySince) => {
    const movesPlan = sensorDaysMovePlan(sensorDays.current, days);
    if (!sameSensorDays(sensorDays.current, days)) {
      sensorDays.current = days;
      changeSensorDays(() => days);
    }
    if (!movesPlan) return;
    update((current) => withSensorDaysPlanned(current, today, awaySince, answered.current, days));
  };

  const forgetSensorDays = (): void => {
    sensorDays.current = NO_SENSOR_DAYS;
    changeSensorDays(() => NO_SENSOR_DAYS);
  };

  return { heldSensorDays, sensorDays, forgetSensorDays, receiveSensorDays };
}
