import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../day/calendar';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

/**
 * The days passing reaching the garden, which is what makes a plant grow.
 *
 * The edge, in the same shape `season/use-sown.ts` is the edge for an answer and
 * `season/use-forecast-refresh.ts` is for the weather: the store and the app's
 * one clock, with the rule in `season/grown.ts`. Nothing is decided here.
 *
 * Driven by the clock rather than by the render. `use-clock.ts` reads again on
 * the two events that can make the held instant wrong, the app returning to the
 * foreground and the phone's own calendar turning over, so a phone left on the
 * kitchen table overnight grows its garden the moment it is picked up.
 */

/** Moves every plant to the stage today has brought it to. */
export function useGrowingPlants(): void {
  const { season, grow } = useSeasonStore();
  const clock = useClock();
  const today = deviceDateOf(clock);
  // The day this hook has already grown the garden for. Comparing the date
  // rather than the season is what makes a new day the only trigger: every other
  // write to the season hands back a fresh object on the same day.
  const grown = useRef<string | null>(null);

  useEffect(() => {
    if (season === null || grown.current === today) return;
    grown.current = today;
    grow(today);
  }, [season, today, grow]);
}
