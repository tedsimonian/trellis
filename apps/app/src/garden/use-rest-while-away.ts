import { useEffect, useRef } from 'react';

import { awayFor } from '../day/away';
import { deviceDateOf } from '../day/calendar';
import { useAway } from '../day/use-away';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

import { bedsRestedWhileAway } from './rest-while-away';

/**
 * The product putting a garden down because nobody has answered for a whole
 * growing season.
 *
 * The edge, in the same shape `season/use-forecast-refresh.ts` is the edge for
 * the forecast: the real clock and the real store, with the rule in
 * `rest-while-away.ts` and the fold in `day/season.ts`. Nothing is decided here.
 *
 * It is mounted at the app rather than on the Tasks screen, unlike the sentence
 * this shares its trigger with. The band is something the day says and only the
 * day can say it; this changes the garden, and a garden nobody plans for any
 * more must not depend on which tab the gardener happened to open first.
 *
 * **Nothing runs while the app is shut**, so the rest lands on the morning the
 * gardener comes back rather than at some point during their absence. That is
 * the honest reading of it and it is what the product means either way: it is
 * refusing to pick a year-old plan back up, on the first morning it is able to
 * refuse anything at all. The same morning asks the gardener what they came back
 * to, so the answer arrives beside the question rather than being discovered
 * later.
 */

/**
 * Rests every bed the gardener was still tending, on the one morning the day
 * says they have been away a whole season.
 *
 * The clock is the trigger, exactly as it is for the forecast, and the absence
 * is read through `awayFor` so there is one reading of it rather than two. That
 * function answers on the morning back and on no other morning, which is what
 * bounds this to happening once.
 *
 * A second run on the same morning is safe twice over: the instant is spent, and
 * `withRestedWhileAway` hands the same season back where every bed named is
 * already resting, so nothing rebuilds.
 */
export function useRestWhileAway(): void {
  const { season, restWhileAway } = useSeasonStore();
  const clock = useClock();
  const today = deviceDateOf(clock);
  // Read here as well as on the day, because the record is one read of one
  // device key and `useAway` brings it up to date rather than writing it twice:
  // it hands back the same object where the visit changes nothing.
  const record = useAway(today);
  // The instant this hook has already acted on, for the reason
  // `useForecastRefresh` keeps one: the clock hands the same object back until
  // the day turns over or the app returns, so every render in between finds its
  // own instant already spent.
  const acted = useRef<Date | null>(null);

  useEffect(() => {
    if (season === null || record === null || acted.current === clock) return;
    acted.current = clock;
    const beds = bedsRestedWhileAway(awayFor(season, record, today), season.spaces);
    if (beds.length === 0) return;
    restWhileAway(
      beds.map((bed) => bed.id),
      today,
    );
  }, [season, record, clock, today, restWhileAway]);
}
