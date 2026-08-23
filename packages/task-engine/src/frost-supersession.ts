import {
  lastUsableDate,
  type GardenSpace,
  type Task,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';

import { isTheSameJob, type JobIdentity } from './subject.js';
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
 *
 * **The invariant both writers hold is that the gardener never has two cards
 * about one night, and never fewer than one.** A supersession is a correction
 * to a card they are already holding rather than a new job, so retiring the
 * stale one is only safe once the fresh one is out. Two ways were open for it
 * not to be: the caps could withhold it, which `unwithholdableIn` now refuses,
 * and the promotion could fail, which is why neither writer files a retirement
 * until the replacement has actually landed.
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

/**
 * Today's candidate for the same job, or nothing.
 *
 * `isTheSameJob` is the pairing, which is the same call `rejectForDuplicate`
 * makes, so what this replaces and what that refuses can never be two different
 * jobs. It reads on both sides of promotion: before it to decide what is being
 * replaced, and after it to decide whether the replacement really landed.
 */
function proposalFor(
  space: GardenSpace,
  task: Task,
  candidates: readonly TaskCandidate[],
): TaskCandidate | undefined {
  return candidates.find((candidate) => isTheSameJob(space, candidate, task));
}

/**
 * The open frost tasks today's pass would replace rather than repeat.
 *
 * A task today's generator no longer proposes at all is not here: that one has
 * lost its weather, which is revalidation's own judgement and files a different
 * reason. This is the narrower case where the job still holds and the card has
 * gone stale about which night, or about how hard, the frost is.
 *
 * The night is the trigger and the band is the other one, so a walk over one
 * committed recording can reach this even though a forecast row's own band never
 * moves between the days of that walk: the first protective night moves forward
 * as nights are used up, and a card still open when the night after it enters
 * the lookahead is a card about a night that has gone. A caller whose open set
 * still holds a card whose window has closed therefore has to take it out before
 * asking, which `replaceableIn` in the replay does.
 *
 * @param space - The space both the tasks and the candidates belong to.
 * @param openTasks - Every task still released in the space.
 * @param candidates - What the generator proposes today, before validation.
 * @returns The tasks to retire, so the fresh candidate is no longer a duplicate.
 */
export function supersededFrostTasks(
  space: GardenSpace,
  openTasks: readonly Task[],
  candidates: readonly TaskCandidate[],
): readonly Task[] {
  return openTasks.filter((task) => {
    if (familyOf(task.template_id) !== SUPERSEDING_FAMILY) return false;
    const proposed = proposalFor(space, task, candidates);
    return proposed !== undefined && !namesTheSameFrost(task, proposed);
  });
}

/**
 * Today's candidates that replace a card the gardener already holds.
 *
 * The other side of `supersededFrostTasks`, off the same pairing, so what the
 * validator exempts and what the writer retires cannot come apart. A candidate
 * here is not new work competing for the gardener's week: it says the same job
 * over again with the night or the band corrected, and the card it corrects is
 * already on their screen.
 *
 * @param space - The space both the tasks and the candidates belong to.
 * @param superseded - The open tasks this pass is replacing.
 * @param candidates - What the generator proposed today.
 * @returns The candidates that stand in for one of those tasks.
 */
export function frostReplacements(
  space: GardenSpace,
  superseded: readonly Task[],
  candidates: readonly TaskCandidate[],
): ReadonlySet<TaskCandidate> {
  const replacements = new Set<TaskCandidate>();
  for (const task of superseded) {
    const proposed = proposalFor(space, task, candidates);
    if (proposed !== undefined) replacements.add(proposed);
  }
  return replacements;
}

/**
 * The supersessions whose replacement really did come out.
 *
 * The gardener must never hold two cards about one night, and never fewer than
 * one. `supersededFrostTasks` answers the first half by naming what to retire;
 * this answers the second, and it is what both writers file against. A
 * replacement can still fail to land after the judgement was made, because the
 * validator has other reasons to refuse a candidate and a promotion can fail on
 * its own account, and the honest answer there is to keep the stale card and
 * file nothing: a card naming the wrong night is worth more than no card at all
 * on the night the plants die.
 *
 * @param space - The space both the tasks and the released jobs belong to.
 * @param superseded - The open tasks this pass proposed to retire.
 * @param released - The candidates that actually came out.
 * @returns The tasks whose replacement is on the gardener's screen.
 */
export function supersessionsHonoured(
  space: GardenSpace,
  superseded: readonly Task[],
  released: readonly JobIdentity[],
): readonly Task[] {
  return superseded.filter((task) => released.some((job) => isTheSameJob(space, job, task)));
}
