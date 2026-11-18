import { useEffect, useRef } from 'react';

import { readAwaySince } from '../store/away-store';
import { deviceDateOf } from '../model/calendar';
import { forecastFor } from './season-for';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import { forecastIsWorthFetching } from './refresh';
import { ignoreFailure } from '../model/log';

export function useForecastRefresh(): void {
  const { season, refreshForecast, grow } = useSeasonStore();
  const clock = useClock();
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    if (!forecastIsWorthFetching({ issuedAt: season.forecast.issued_at, at: clock })) return;
    const today = deviceDateOf(clock);
    const { location } = season.spaces[0];
    void readAwaySince(today).then(async (awaySince) => {
      try {
        refreshForecast({ forecast: await forecastFor(location, clock), awaySince }, today);
      } catch {
        ignoreFailure();
      }
      grow(today, awaySince);
    });
  }, [season, clock, refreshForecast, grow]);
}
