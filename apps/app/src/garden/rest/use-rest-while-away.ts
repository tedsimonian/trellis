import { useEffect, useRef } from 'react';

import { awayFor } from '../../store/away-record';
import { deviceDateOf } from '../../model/calendar';
import { useAway } from '../../store/use-away';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

import { spacesRestedWhileAway } from './rest-while-away';

export function useRestWhileAway(): void {
  const { season, restWhileAway } = useSeasonStore();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const record = useAway(today).record;
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || record === null || acted.current === clock) return;
    acted.current = clock;
    const spaces = spacesRestedWhileAway(awayFor(season, record, today, []), season.spaces);
    if (spaces.length === 0) return;
    restWhileAway(
      spaces.map((space) => space.id),
      today,
    );
  }, [season, record, clock, today, restWhileAway]);
}
