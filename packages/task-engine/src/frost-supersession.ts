import { lastUsableDate, type Task, type TaskCandidate, type TaskFamily } from '@trellis/domain';

import { familyOf } from './templates.js';

/**
 * When a fresh frost candidate retires the open frost task it would duplicate.
 *
 * A frost window closes on the frosty night, so one task now spans every night
 * of a warning rather than one night of it. `rejectForDuplicate` refuses a
 * candidate whose window overlaps an open task's, which is right for every
 * ordinary job and wrong here: the subject of a frost card keeps moving under
 * it, so from the raising pass onward every later pass was refused and the task
 * kept the night and the band it was minted with.
 *
 * Two things went wrong with that, and both were read by a gardener. A cold
 * snap first seen at the elevated band and sharpening to high stayed frozen at
 * the elevated band's urgency, so the one thing that band decides, whether the
 * frost interrupt breaks through, was decided by a forecast three days old. And
 * a nearer night entering the forecast under an open card for a later one was
 * swallowed, so the card named Friday on the night the plants were killed.
 *
 * **This is `frost.protect` alone**, and `rejectForDuplicate` is untouched.
 * Whether an ordinary job should be reissued when its own figures move is a
 * separate question with a separate answer, and a weather task whose subject
 * keeps moving under it is not the case that question is about.
 *
 * It is a judgement rather than a write. The engine turns it into a
 * `Cancellation` through `revalidate`, so the retirement still goes through
 * `set_task_status` and the promotion still goes through `promote_candidate`;
 * the device replay drops the retired task out of its own ledger. Both reach the
 * same garden, which is the whole reason the judgement lives here rather than in
 * either of them.
 */

/** The one family a fresher candidate may retire an open task for. */
const SUPERSEDING_FAMILY: TaskFamily = 'frost.protect';

/**
 * Whether an open frost task and today's candidate are about the same frost.
 *
 * Two readings, because two things about a frost card can move under it.
 *
 * The night is `lastUsableDate`, which is the window's own final day and is
 * therefore the frosty night itself now that the window closes on it. It is
 * read rather than taken from the `frost_night` slot because that slot holds a
 * phrase: "tonight" said on two different days names two different nights, and
 * "on Thursday night" said on two different days names one.
 *
 * The band is `urgency`, which is its faithful image: `FROST_URGENCY_BY_BAND`
 * maps the high band to 5 and the elevated one to 4 and nothing else reaches
 * either figure through this family, so two frost jobs of one urgency came from
 * one band.
 *
 * @param task - The open frost task the gardener is holding.
 * @param candidate - Today's candidate for the same planting and template.
 * @returns True when the card already says what today's pass would say.
 */
function namesTheSameFrost(task: Task, candidate: TaskCandidate): boolean {
  return lastUsableDate(task) === lastUsableDate(candidate) && task.urgency === candidate.urgency;
}

/** Today's candidate for the same planting and template, or nothing. */
function proposalFor(task: Task, candidates: readonly TaskCandidate[]): TaskCandidate | undefined {
  return candidates.find(
    (candidate) =>
      candidate.planting_id === task.planting_id && candidate.template_id === task.template_id,
  );
}

/**
 * The open frost tasks today's pass would replace rather than repeat.
 *
 * A task today's generator no longer proposes at all is not here: that one has
 * lost its weather, which is revalidation's own judgement and files a different
 * reason. This is the narrower case where the job still holds and the card has
 * gone stale about which night, or about how hard, the frost is.
 *
 * Nothing fires inside a single replay over one committed recording, because a
 * forecast row's own band never moves between the days of one walk and the first
 * protective night only ever moves forward as nights are used up. It fires where
 * a forecast is fetched again, which is every scheduled pass and every rebuild a
 * fresh forecast triggers on the phone.
 *
 * @param openTasks - Every task still released in the space.
 * @param candidates - What the generator proposes today, before validation.
 * @returns The tasks to retire, so the fresh candidate is no longer a duplicate.
 */
export function supersededFrostTasks(
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
): readonly Task[] {
  return openTasks.filter((task) => {
    if (familyOf(task.template_id) !== SUPERSEDING_FAMILY) return false;
    const proposed = proposalFor(task, candidates);
    return proposed !== undefined && !namesTheSameFrost(task, proposed);
  });
}
