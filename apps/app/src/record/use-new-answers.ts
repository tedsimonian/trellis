import { useEffect, useRef } from 'react';

import { deviceDateOf } from '../day/calendar';
import type { Season } from '../day/season';
import { useClock } from '../use-clock';
import { useSeasonStore } from '../use-season';

import { useRecord } from './provider';
import type { AnswerLog } from './answers';

/**
 * Running a rule once for every new answer the gardener gives, wherever they
 * gave it.
 *
 * Two bridges are built on this and both are the same shape: a seed going into
 * the ground when a sowing job is answered Done, and a plant reaching its next
 * stage when a question about it is answered. Each reads the append-only answer
 * log against the season, folds what it finds into the season, and does nothing
 * at all the rest of the time. One implementation rather than two, because two
 * would drift and the second would quietly stop being what the first proves.
 *
 * **Driven by the log rather than by the render.** A new answer is the only
 * thing that can move a garden, and a season carries a whole summer of jobs to
 * read against. The log is one object per answer given, so comparing the one
 * already acted on is the whole of the guard: an ordinary render hands back the
 * log the last one held and finds it already spent. Each caller keeps its own,
 * because the two bridges read different answers out of the same log and neither
 * may spend the other's trigger.
 *
 * **A log that arrives before the season is not lost.** The guard is only
 * recorded once there is a season to read it against, so an answer is acted on
 * when the device finishes reading the garden.
 *
 * It reads both stores because the two halves of an answer live in different
 * places and always have: what the gardener said is in the answer log, and what
 * the garden is is in the season. `RecordProvider` sits above `SeasonProvider`
 * in `app.tsx`, which is what lets one component read both.
 *
 * Nothing is decided here. This is the edge, in the shape every other boundary
 * in this app keeps, and the rules are `season/sown.ts` and `season/observed.ts`.
 */

/**
 * Calls the rule once for each new answer log, with the day the app is on.
 *
 * @param act - What to do with the gardener's answers. A caller may write it
 *        inline: it is in the effect's own dependencies, and a render that
 *        changes nothing but the rule finds the log already spent and returns.
 */
export function useNewAnswers(act: (season: Season, log: AnswerLog, today: string) => void): void {
  const { season } = useSeasonStore();
  const { log } = useRecord();
  const clock = useClock();
  // The log this caller has already acted on. Comparing the object rather than
  // counting answers is what makes a new answer the only trigger: the record
  // store hands the same log back until somebody answers something.
  const acted = useRef<AnswerLog | null>(null);

  useEffect(() => {
    if (season === null || log === null || acted.current === log) return;
    acted.current = log;
    act(season, log, deviceDateOf(clock));
  }, [season, log, clock, act]);
}
