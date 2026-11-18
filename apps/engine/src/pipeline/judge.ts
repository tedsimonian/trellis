import type { GardenSpace, JudgedCandidate, Task, TaskCandidate } from '@trellis/domain';
import {
  judgeDay,
  saidNotYetOnThePhone,
  settledOnThePhone,
  type GenerationContext,
  type PhoneAnswer,
} from '@trellis/task-engine';

import type { CropFault } from '../read/space.js';
import { cancellationsOf, type Cancellation } from './cancellations.js';

export interface DayJudgment {
  readonly candidates: readonly TaskCandidate[];
  readonly proposed: readonly Cancellation[];
  readonly judged: readonly JudgedCandidate[];
  readonly validated: readonly TaskCandidate[];
}

function tasksOfUnreadCrops(
  space: GardenSpace,
  openTasks: readonly Task[],
  skipped: readonly CropFault[],
): ReadonlySet<string> {
  const lost = new Set(skipped.map((fault) => fault.slug));
  const unread = new Set(
    space.plantings.filter((row) => lost.has(row.crop_slug)).map((row) => row.id),
  );
  return new Set(
    openTasks
      .filter((task) => task.planting_id !== null && unread.has(task.planting_id))
      .map((task) => task.id),
  );
}

export function isStillOpen(cancelled: readonly Cancellation[]): (task: Task) => boolean {
  const gone = new Set(cancelled.map((cancellation) => cancellation.task.id));
  return (task) => !gone.has(task.id);
}

export function judgeTheDay(
  context: GenerationContext,
  answers: readonly PhoneAnswer[],
  skipped: readonly CropFault[],
): DayJudgment {
  const day = judgeDay({
    ...context,
    answered: settledOnThePhone(context.space, context.openTasks, answers),
    notYet: saidNotYetOnThePhone(context.space, context.openTasks, answers),
    leftAlone: tasksOfUnreadCrops(context.space, context.openTasks, skipped),
  });
  return {
    candidates: day.candidates,
    proposed: cancellationsOf(day),
    judged: day.judged,
    validated: day.validated,
  };
}
