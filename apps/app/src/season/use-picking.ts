import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { pickingAnswersFrom } from './picking';

/**
 * What the gardener answered about picking reaching the garden, which is what
 * lets the product ask whether a crop is finished and then believe the answer.
 *
 * The edge, and it decides nothing: the rule is `season/picking.ts`, the rebuild
 * is `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`. The seventh bridge of exactly that shape, beside
 * the seed going into the ground, the thing the gardener now has, the plant
 * reaching its next stage, the work that moved it there, the job that is done
 * for good and the day a plant was watered.
 */

/**
 * Records everything the picking answers settle, the moment any of them is given.
 *
 * Nothing is filtered here. A log holding no picking answer produces no entries,
 * and a season with nothing to settle comes back as the same object, so the
 * common case costs one read of the log and no render at all.
 */
export function usePickingAnswers(): void {
  const { pick } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    pick(pickingAnswersFrom(season, log), today);
  });
}
