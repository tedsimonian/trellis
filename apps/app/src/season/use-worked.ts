import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { workDoneFrom } from './worked';

/**
 * The gardener finishing a job reaching the plant it was about.
 *
 * The edge, and it decides nothing: the rule is `season/worked.ts`, the rebuild
 * is `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`.
 */

/** Moves a plant on, or counts a day of its hardening-off run, as jobs are answered. */
export function useWorkedPlantings(): void {
  const { work } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    work(workDoneFrom(season, log), today);
  });
}
