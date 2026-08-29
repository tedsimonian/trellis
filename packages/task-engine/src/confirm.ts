import {
  CONFIRMATION_GRACE_DAYS_BY_FAMILY,
  CONFIRMATION_WINDOW_DAYS,
  differenceInDays,
  type Task,
} from '@trellis/domain';

import { passDay, type GenerationContext } from './context.js';
import { familyOf } from './templates.js';
import { COMPLETION_WORDS_BY_FAMILY } from './verbs.js';

/**
 * The question the engine asks instead of assuming.
 *
 * Plan section 5.10, and it is the mechanism behind the vision's own rule that
 * the user's input is always the source of truth. Without this family there is
 * only the assumption: a window closes, nothing is said, and the engine records
 * a silence as though it were a fact. With it there is a step in between. One
 * card asks, and the answer arrives as `actor = 'user'` with `user_completed`
 * or `user_declined` behind it, which `data/enums/status_reason.yaml` calls a
 * fact, rather than as `window_elapsed_no_response`, which the same file calls
 * the one reason that marks an assumption.
 *
 * That distinction is what plan section 5.10 counts. Repeated engine expiries of
 * one family mean the cadence is wrong for this gardener. Repeated declines mean
 * they have decided against the work, which is not the same signal and must not
 * be read as the same one.
 *
 * Pure, like every other rule here: the instant and the unanswered jobs both
 * arrive in the context.
 */

/** What one unanswered job produces, before the builder turns it into a candidate. */
export interface ConfirmationRequest {
  /** The job being asked about. The candidate's `subject_task_id`. */
  readonly missed: Task;
  /** The bare verb for that job's kind of work, which the question is built from. */
  readonly job: string;
  /** How long the question stands, in days, before it is clamped by the family's bounds. */
  readonly windowDays: number;
}

/**
 * Whether the question is due today.
 *
 * A band and not a floor, which is the difference between asking once and
 * nagging. The floor is the family's own grace period, because a window closing
 * is not evidence of anything: three days late is normal gardening and a product
 * that asked the same morning would be a product that hurries somebody through
 * their own garden.
 *
 * The ceiling is that floor plus the length of the question's own window, and it
 * is exclusive. A question raised on the first day of the band stands until the
 * last day of it, so an inclusive ceiling would leave exactly one day on which
 * the first question had just closed and a second could be raised about the same
 * job. Measured against the committed season on 2026-08-13: three jobs were
 * asked about twice, on that one day each.
 *
 * @param task - The job whose window closed.
 * @param at - The instant the pass is running at.
 * @returns True when the question is due.
 */
function askableNow(task: Task, at: Date): boolean {
  const grace = CONFIRMATION_GRACE_DAYS_BY_FAMILY[familyOf(task.template_id)];
  if (grace === null) return false;
  const sinceClosed = differenceInDays(task.window_end, at);
  return sinceClosed >= grace && sinceClosed < grace + CONFIRMATION_WINDOW_DAYS;
}

/**
 * Whether a question about this job is already standing.
 *
 * Stated here rather than left to the validator's duplicate check, which keys on
 * the template and the planting and would therefore also be true of a question
 * about a different job on the same plant. The two rules are both wanted and
 * they are not the same rule: this one says a job is never asked about twice,
 * and the duplicate check says one plant is never asked two things at once.
 *
 * @param task - The job in question.
 * @param open - The tasks the space is already carrying.
 * @returns True when something open already asks about it.
 */
function alreadyAsked(task: Task, open: readonly Task[]): boolean {
  return open.some((each) => each.subject_task_id === task.id);
}

/**
 * The oldest gap in the record first.
 *
 * The order decides which question survives, because two confirmations about one
 * planting carry the same template and overlapping windows and the validator's
 * duplicate check keeps whichever it saw first. The oldest is the right one to
 * keep: it is the closest to the end of the span the gardener could still file
 * an answer inside, and the other will be raised again tomorrow.
 */
function oldestFirst(left: Task, right: Task): number {
  return left.window_end.getTime() - right.window_end.getTime();
}

/**
 * The jobs this pass should ask about.
 *
 * A job with no planting behind it is never asked about, and the reason is the
 * question rather than the plumbing. The design system's confirmation card says a
 * confirmation "is filed against the thing it asks about", and the two families
 * that carry no planting are the two the grace table already answers null for.
 *
 * @param context - The assembled context, which carries the unanswered jobs.
 * @returns One request per job worth asking about, oldest gap first.
 */
export function confirmationsDue(context: GenerationContext): readonly ConfirmationRequest[] {
  return [...context.unanswered]
    .filter(
      (task) =>
        task.planting_id !== null &&
        askableNow(task, passDay(context)) &&
        !alreadyAsked(task, context.openTasks),
    )
    .sort(oldestFirst)
    .map((missed) => ({
      missed,
      job: COMPLETION_WORDS_BY_FAMILY[familyOf(missed.template_id)].asked,
      windowDays: CONFIRMATION_WINDOW_DAYS,
    }));
}

/**
 * How long a job is left alone after its window closes before the engine gives
 * up on it, in days.
 *
 * The confirmation's whole opportunity, derived from the two figures the rule
 * itself uses rather than chosen: the family's grace period, plus the last day
 * of the band the question may be raised in, plus the span it then stands for.
 * The band's ceiling is exclusive, which is where the minus one comes from.
 *
 * Expiring any sooner would expire a job the gardener is still being asked
 * about, which is the product answering its own question.
 *
 * @param task - The job whose window closed.
 * @returns The number of days, or zero for the two families never asked about.
 */
export function confirmationOpportunityDays(task: Task): number {
  const grace = CONFIRMATION_GRACE_DAYS_BY_FAMILY[familyOf(task.template_id)];
  if (grace === null) return 0;
  const lastDayItCanBeRaised = grace + CONFIRMATION_WINDOW_DAYS - 1;
  return lastDayItCanBeRaised + CONFIRMATION_WINDOW_DAYS;
}
