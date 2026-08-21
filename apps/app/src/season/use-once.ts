import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { oneTimeJobsFrom } from './once';

/**
 * A job the gardener has done for the last time reaching the garden, which is
 * what stops it being offered again next week.
 *
 * The edge, and it decides nothing: the rule is `season/once.ts`, the rebuild is
 * `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`. The fifth bridge of exactly that shape, beside
 * the seed going into the ground, the thing the gardener now has, the plant
 * reaching its next stage and the work that moved it there.
 */

/**
 * Records a one-time job the moment it is answered Done.
 *
 * Nothing is filtered here. A log holding no answer to a one-time job produces
 * no records, and a season with nothing to settle comes back as the same object,
 * so the common case costs one read of the log and no render at all.
 */
export function useSettledJobs(): void {
  const { settle } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    settle(oneTimeJobsFrom(season, log), today);
  });
}
