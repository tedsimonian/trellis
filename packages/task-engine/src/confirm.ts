import { differenceInDays, type Task, type TaskFamily } from '@trellis/domain';

import { passDay, type GenerationContext } from './context.js';
import { familyOf, templateIdOf } from './templates.js';
import { TOO_LATE_TEMPLATE_ID } from './too-late-notice.js';
import { completionWordsFor } from './verbs.js';

const CONFIRMATION_GRACE_DAYS_BY_FAMILY: Readonly<Record<TaskFamily, number | null>> = {
  'water.outdoor': 1,
  'water.indoor': 1,
  'water.greenhouse': 1,
  'frost.protect': 1,
  'heat.protect': 1,
  'greenhouse.vent': 1,
  harden_off: 1,
  'sow.direct': 3,
  'sow.indoor': 3,
  'sow.succession': 3,
  transplant: 3,
  graft: 3,
  pot_on: 3,
  thin: 3,
  support: 3,
  'prune.pinch': 3,
  pollinate: 3,
  'light.adjust': 3,
  'greenhouse.condition': 3,
  harvest: 3,
  acquire: 3,
  end_of_life: 3,
  'observe.confirm': null,
  'greenhouse.read': null,
};

const CONFIRMATION_WINDOW_DAYS = 3;

export interface ConfirmationRequest {
  readonly missed: Task;
  readonly job: string;
  readonly windowDays: number;
}

function askableNow(task: Task, at: Date): boolean {
  const grace = CONFIRMATION_GRACE_DAYS_BY_FAMILY[familyOf(templateIdOf(task))];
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
      job: completionWordsFor(templateIdOf(missed)).asked,
      windowDays: CONFIRMATION_WINDOW_DAYS,
    }));
}

export function confirmationOpportunityDays(task: Task): number {
  const grace = CONFIRMATION_GRACE_DAYS_BY_FAMILY[familyOf(templateIdOf(task))];
  if (grace === null) return 0;
  const lastDayItCanBeRaised = grace + CONFIRMATION_WINDOW_DAYS - 1;
  return lastDayItCanBeRaised + CONFIRMATION_WINDOW_DAYS;
}
