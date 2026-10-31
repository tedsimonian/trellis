import {
  CONFIRMATION_GRACE_DAYS_BY_FAMILY,
  CONFIRMATION_WINDOW_DAYS,
  differenceInDays,
  type Task,
} from '@trellis/domain';

import { passDay, type GenerationContext } from './context.js';
import { familyOf } from './templates.js';
import { TOO_LATE_TEMPLATE_ID } from './too-late-notice.js';
import { completionWordsFor } from './verbs.js';

export interface ConfirmationRequest {
  readonly missed: Task;
  readonly job: string;
  readonly windowDays: number;
}

function askableNow(task: Task, at: Date): boolean {
  const grace = CONFIRMATION_GRACE_DAYS_BY_FAMILY[familyOf(task.template_id)];
  if (grace === null) return false;
  const sinceClosed = differenceInDays(task.window_end, at);
  return sinceClosed >= grace && sinceClosed < grace + CONFIRMATION_WINDOW_DAYS;
}

function alreadyAsked(task: Task, open: readonly Task[]): boolean {
  return open.some((each) => each.subject_task_id === task.id);
}

function oldestFirst(left: Task, right: Task): number {
  return left.window_end.getTime() - right.window_end.getTime();
}

export function confirmationsDue(context: GenerationContext): readonly ConfirmationRequest[] {
  return [...context.unanswered]
    .filter(
      (task) =>
        task.planting_id !== null &&
        task.template_id !== TOO_LATE_TEMPLATE_ID &&
        askableNow(task, passDay(context)) &&
        !alreadyAsked(task, context.openTasks),
    )
    .sort(oldestFirst)
    .map((missed) => ({
      missed,
      job: completionWordsFor(missed.template_id).asked,
      windowDays: CONFIRMATION_WINDOW_DAYS,
    }));
}

export function confirmationOpportunityDays(task: Task): number {
  const grace = CONFIRMATION_GRACE_DAYS_BY_FAMILY[familyOf(task.template_id)];
  if (grace === null) return 0;
  const lastDayItCanBeRaised = grace + CONFIRMATION_WINDOW_DAYS - 1;
  return lastDayItCanBeRaised + CONFIRMATION_WINDOW_DAYS;
}
