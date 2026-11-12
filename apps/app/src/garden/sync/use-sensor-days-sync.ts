import { useEffect, useRef } from 'react';

import { ignoreFailure } from '../../crash/log';
import { readAwaySince } from '../../day/away-store';
import { useClock } from '../../device/use-clock';
import { deviceDateOf } from '../../model/calendar';
import { mintedFor } from '../../model/identities';
import { useSeasonStore } from '../../store/season';
import { sensorDaysSince } from '../../store/sensor-days';

import { readIdentities } from './identity-store';
import { readSensorRainDays } from './read-sensor-days';

export function useSensorDaysSync(): void {
  const { season, receiveSensorDays } = useSeasonStore();
  const clock = useClock();
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    const today = deviceDateOf(clock);
    const spaceIds = season.spaces.map((space) => space.id);
    void readIdentities()
      .then(async (identities) => {
        const minted = spaceIds.flatMap((spaceId) => mintedFor(identities, spaceId) ?? [])[0];
        if (minted === undefined) return;
        const days = await readSensorRainDays(minted.space, sensorDaysSince(today), today);
        if (days === null) return;
        receiveSensorDays(days, today, await readAwaySince(today));
      })
      .catch(ignoreFailure);
  }, [season, clock, receiveSensorDays]);
}
