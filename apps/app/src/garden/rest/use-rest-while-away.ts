import { useEffect, useRef } from 'react';

import { awayFor } from '../../day/away';
import { deviceDateOf } from '../../model/calendar';
import { useAway } from '../../day/use-away';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

import { bedsRestedWhileAway } from './rest-while-away';

export function useRestWhileAway(): void {
  const { season, restWhileAway } = useSeasonStore();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const record = useAway(today).record;
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || record === null || acted.current === clock) return;
    acted.current = clock;
    const beds = bedsRestedWhileAway(awayFor(season, record, today, []), season.spaces);
    if (beds.length === 0) return;
    restWhileAway(
      beds.map((bed) => bed.id),
      today,
    );
  }, [season, record, clock, today, restWhileAway]);
}
