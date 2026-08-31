import type { Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import type { Removal } from '../removal/ask';

/**
 * The question that asks whether a crop is finished, as a surface sees it.
 *
 * `voice-is-it-finished.html`: a crop picked again and again through one season
 * has no ending the product can work out on its own, so it asks. The judgement
 * behind the card is `packages/task-engine/src/finished.ts`; this is only the
 * two things a screen has to know about the answer, which is that the card
 * carries a different pair of answers and that one of them opens the
 * confirmation.
 *
 * **It is a question and not work, so the card leads nowhere.** The two
 * observation questions already do, and for the same three reasons: the whole
 * question is in the body, there is no technique behind going out to look, and
 * the family's own completion words are for the clearing rather than for the
 * asking, so a detail view under it would offer *I have cleared it* to a
 * gardener who has been asked *is it finished*. `timeline-task-detail.html` is a
 * card about explaining a job, and this is not one. It is a local decision
 * rather than a drawn one, and it is staged in
 * `docs/design-requests/2026-08-24-when-a-crop-is-finished.md`.
 *
 * It differs from a confirmation in what the card draws, which is why it is not
 * one: it carries a real window and a real status line, because a crop that is
 * finished is finished this week and one nobody looks at goes on being watered.
 *
 * Pure, and no React in it, which is the split every surface in this app keeps.
 */

/**
 * Whether the job on the surface is the question about a crop being finished.
 *
 * The family is read off the template the job was written from, which is the one
 * place a released task carries it; see `familyOf`.
 *
 * @param task - The job on the surface, or null where it has none.
 * @returns True where it is that question.
 */
export function asksIfFinished(task: Task | null): boolean {
  return task !== null && familyOf(task.template_id) === 'end_of_life';
}

/**
 * What the confirmation would be opened about, or null.
 *
 * The plant the question named, in the space that holds it, which is exactly
 * what a gardener taking a plant out from the garden itself opens. There is one
 * confirmation surface with four callers and this is the fourth of them; nothing
 * here draws anything or decides what it says.
 *
 * A question naming no plant can never arise, because `ruleAskIfFinished` is a
 * per-planting rule, and it is answered with null rather than asserted: the day
 * would otherwise be one bad candidate away from a crash.
 *
 * @param task - The question the gardener has just answered.
 * @returns What to ask about taking out, or null where there is no plant.
 */
export function takingOutAfter(task: Task): Removal | null {
  if (task.planting_id === null) return null;
  return { kind: 'planting', spaceId: task.garden_space_id, plantingId: task.planting_id };
}
