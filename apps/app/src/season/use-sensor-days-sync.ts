import { useEffect, useRef } from 'react';

import { ignoreFailure } from '../crash/log';
import { readAwaySince } from '../day/away-store';
import { useClock } from '../device/use-clock';
import { deviceDateOf } from '../model/calendar';
import { useSeasonStore } from '../store/season';

import { readSensorRainDays } from './read-sensor-days';
import { sensorDaysSince } from './sensor-days';

export function useSensorDaysSync(): void {
  const { season, receiveSensorDays } = useSeasonStore();
  const clock = useClock();
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    const today = deviceDateOf(clock);
    void readSensorRainDays(sensorDaysSince(today))
      .then(async (days) => {
        if (days === null) return;
        receiveSensorDays(days, today, await readAwaySince(today));
      })
      .catch(ignoreFailure);
  }, [season, clock, receiveSensorDays]);
}
