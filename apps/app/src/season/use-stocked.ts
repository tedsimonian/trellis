import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { stockingsFrom } from './stocked';

/**
 * The gardener saying they have the thing, reaching the garden, which is what
 * closes the job that asked for it.
 *
 * The edge, and it decides nothing: the rule is `season/stocked.ts`, the rebuild
 * is `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`. The third bridge of exactly that shape, beside
 * the seed going into the ground and the plant reaching its next stage.
 */

/**
 * Marks a supply the moment the job asking for it is answered Done.
 *
 * Nothing is filtered here. A log holding no acquisition answers produces no
 * stockings, and a season with nothing to mark comes back as the same object, so
 * the common case costs one read of the log and no render at all.
 */
export function useStockedSupplies(): void {
  const { stock } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    stock(stockingsFrom(season, log), today);
  });
}
