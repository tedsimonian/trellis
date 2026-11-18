import { useEffect, useRef } from 'react';

import { readAwaySince } from '../store/away-store';
import { deviceDateOf } from '../model/calendar';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import { forecastIsWorthFetching } from './refresh';

export function useGrowingPlants(): void {
  const { season, grow } = useSeasonStore();
  const clock = useClock();
  const today = deviceDateOf(clock);
  const grown = useRef<string | null>(null);
  const waiting =
    season !== null && forecastIsWorthFetching({ issuedAt: season.forecast.issued_at, at: clock });

  useEffect(() => {
    if (season === null || waiting || grown.current === today) return;
    grown.current = today;
    void readAwaySince(today).then((awaySince) => {
      grow(today, awaySince);
    });
  }, [season, waiting, today, grow]);
}
