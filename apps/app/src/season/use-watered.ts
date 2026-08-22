import { useNewAnswers } from '../record/use-new-answers';
import { useSeasonStore } from '../use-season';

import { wateringsFrom } from './watered';

/**
 * A plant the gardener has just watered remembering it, which is what stops the
 * same card being handed over tomorrow morning.
 *
 * The edge, and it decides nothing: the rule is `season/watered.ts`, the rebuild
 * is `season/replan.ts`, and running a rule once per new answer is
 * `record/use-new-answers.ts`. The sixth bridge of exactly that shape, beside
 * the seed going into the ground, the thing the gardener now has, the plant
 * reaching its next stage, the work that moved it there and the job that is
 * finished for good.
 */

/**
 * Records the day a plant was watered the moment the card is answered Done.
 *
 * Nothing is filtered here. A log holding no watering answer produces no
 * records, and a season whose plants already know a later day comes back as the
 * same object, so replaying a whole season's answers costs one read of the log
 * and no render at all.
 */
export function useWateredPlants(): void {
  const { water } = useSeasonStore();

  useNewAnswers((season, log, today) => {
    water(wateringsFrom(season, log), today);
  });
}
