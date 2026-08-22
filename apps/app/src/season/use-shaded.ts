import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { shadingsFrom } from './shaded';

/**
 * A bed the gardener has just shaded remembering how long the cloth is up for,
 * which is what stops the same card being handed over tomorrow morning.
 *
 * The edge, and it decides nothing: the rule is `season/shaded.ts`, the rebuild
 * is `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`. The seventh bridge of exactly that shape, beside
 * the seed going into the ground, the thing the gardener now has, the plant
 * reaching its next stage, the work that moved it there, the job that is
 * finished for good and the plant that has had a drink.
 */

/**
 * Records how long the shade is up the moment a cover card is answered Done.
 *
 * Nothing is filtered here. A log holding no cover answer produces no records,
 * and a season whose beds already know a further day comes back as the same
 * object, so replaying a whole season's answers costs one read of the log and no
 * render at all.
 */
export function useShadedBeds(): void {
  const { shade } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    shade(shadingsFrom(season, log), today);
  });
}
