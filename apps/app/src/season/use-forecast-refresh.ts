import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../day/calendar';
import { forecastFor } from '../onboarding/season-for';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';
import { forecastIsWorthFetching } from './refresh';

/**
 * The forecast being fetched again, and the plan being rebuilt on it.
 *
 * The edge, in the same shape `use-clock.ts` is the edge for the clock: the
 * real request and the real store, with the rule in `refresh.ts` and the
 * rebuild in `replan.ts`. Nothing is decided here.
 *
 * The two triggers are not written down in this file either. They are the two
 * events the app's one clock reads again on, the day turning over and the app
 * coming back to the gardener's hand, so following that clock is the whole of
 * the wiring: an ordinary render hands back the instant the last one held, and
 * that is what the guard below tests. See `clock.ts`.
 *
 * What the gardener sees while this happens is the plan they already had. There
 * is no spinner and nothing in its place: the states card gives the loading
 * vocabulary as a skeleton or nothing, a skeleton is the season sheet's alone,
 * and a whole screen replaced by one would cost the gardener the day they were
 * working through in exchange for a rebuild that usually changes nothing they
 * can see. The new plan takes the old one's place when it is ready.
 */

/**
 * Fetches a fresher forecast when the day turns over and when the app returns,
 * and rebuilds the plan on what comes back.
 *
 * A failure is deliberately silent here. The season keeps the forecast and the
 * plan it already had, which is the gardener's own data and must survive a
 * network that is not there, and the day's own quiet strip is what says the
 * weather is out of date: `freshnessNotice` measures the season's weather
 * against today and writes "I have not been able to check your weather since
 * {day}." A second sentence from here would be the product explaining itself
 * twice.
 */
export function useForecastRefresh(): void {
  const { season, refreshForecast } = useSeasonStore();
  const clock = useClock();
  // The instant this hook has already acted on. Comparing instants rather than
  // counting renders is what makes the clock the only trigger: React hands the
  // same object back until the day turns over or the app returns, so every
  // render in between finds its own instant already spent. It is also what
  // stops a failed fetch being retried on the next render, which would be a
  // request per frame for as long as the network was down.
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || acted.current === clock) return;
    acted.current = clock;
    if (!forecastIsWorthFetching({ issuedAt: season.forecast.issued_at, at: clock })) return;
    // The garden's place, which is the first space's, the same way setting up
    // again reads it in `onboarding/carry-over.ts`. One forecast covers a
    // garden: a gardener's beds are in one place.
    void forecastFor(season.spaces[0].location, clock)
      .then((forecast) => {
        refreshForecast({ forecast, today: deviceDateOf(clock) });
      })
      .catch(() => {
        // Nothing, on purpose. See the note above.
      });
  }, [season, clock, refreshForecast]);
}
