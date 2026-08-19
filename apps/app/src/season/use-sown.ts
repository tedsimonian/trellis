import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../day/calendar';
import { useRecord } from '../record/provider';
import type { AnswerLog } from '../record/answers';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';
import { sowingsFrom } from './sown';

/**
 * The gardener's answers reaching the garden, which is what makes a planting
 * grow.
 *
 * The edge, in the same shape `season/use-forecast-refresh.ts` is the edge for
 * the weather: the two stores and the app's one clock, with the rule in
 * `season/sown.ts` and the rebuild in `season/replan.ts`. Nothing is decided
 * here.
 *
 * It reads both stores because the two halves of the answer live in different
 * places and always have: what the gardener said is in the answer log, and what
 * the garden is is in the season. `RecordProvider` sits above `SeasonProvider`
 * in `app.tsx`, which is what lets one component read both.
 */

/**
 * Moves a planting into the ground the moment its sowing job is answered Done.
 *
 * Driven by the log rather than by the render, because a new answer is the only
 * thing that can put a seed in the ground and a season carries a whole summer of
 * jobs to read against. The log is one object per answer given, so comparing the
 * one already acted on is the whole of the guard: an ordinary render hands back
 * the log the last one held and finds it already spent.
 *
 * A log that arrives before the season is not lost. The guard is only recorded
 * once there is a season to read it against, so the answer is acted on when the
 * device finishes reading the garden.
 *
 * Nothing is filtered here. A log holding no sowing answers produces no sowings,
 * and a season with nothing to move comes back as the same object, so the common
 * case costs one read of the log and no render at all.
 */
export function useSownPlantings(): void {
  const { season, sow } = useSeasonStore();
  const { log } = useRecord();
  const clock = useClock();
  // The log this hook has already acted on. Comparing the object rather than
  // counting answers is what makes a new answer the only trigger: the record
  // store hands the same log back until somebody answers something.
  const acted = useRef<AnswerLog | null>(null);

  useEffect(() => {
    if (season === null || log === null || acted.current === log) return;
    acted.current = log;
    sow(sowingsFrom(season, log), deviceDateOf(clock));
  }, [season, log, clock, sow]);
}
