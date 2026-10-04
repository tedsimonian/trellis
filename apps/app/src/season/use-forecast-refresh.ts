import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../model/calendar';
import { forecastFor } from './season-for';
import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';
import { forecastIsWorthFetching } from './refresh';

export function useForecastRefresh(): void {
  const { season, refreshForecast, grow } = useSeasonStore();
  const clock = useClock();
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    if (!forecastIsWorthFetching({ issuedAt: season.forecast.issued_at, at: clock })) return;
    void forecastFor(season.spaces[0].location, clock)
      .then((forecast) => {
        refreshForecast({ forecast, today: deviceDateOf(clock) });
      })
      .catch(() => {
        // Deliberately empty.
      })
      .finally(() => {
        grow(deviceDateOf(clock));
      });
  }, [season, clock, refreshForecast, grow]);
}
