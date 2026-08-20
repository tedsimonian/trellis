import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { observationsFrom } from './observed';

/**
 * The gardener's answer about a plant reaching the plant, which is what makes it
 * grow on.
 *
 * The edge, and it decides nothing: the rule is `season/observed.ts`, the
 * rebuild is `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`.
 */

/**
 * Moves a plant to its next stage the moment a question about it is answered.
 *
 * Nothing is filtered here. A log holding no answers about a plant produces no
 * observations, and a season with nothing to move comes back as the same object,
 * so the common case costs one read of the log and no render at all.
 */
export function useObservedPlantings(): void {
  const { observe } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    observe(observationsFrom(season, log), today);
  });
}
