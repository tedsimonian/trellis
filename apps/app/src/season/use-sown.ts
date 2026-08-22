import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { sowingsFrom } from './sown';

/**
 * The gardener's answers reaching the garden, which is what makes a planting
 * grow.
 *
 * The edge, and it decides nothing: the rule is `season/sown.ts`, the rebuild is
 * `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`.
 */

/**
 * Moves a planting into the ground the moment its sowing job is answered Done,
 * and sows the batch a succession answer put in.
 *
 * Nothing is filtered here. A log holding no sowing answers produces no sowings,
 * and a season with nothing to move comes back as the same object, so the common
 * case costs one read of the log and no render at all.
 */
export function useSownPlantings(): void {
  const { sow } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    sow(sowingsFrom(season, log), today);
  });
}
