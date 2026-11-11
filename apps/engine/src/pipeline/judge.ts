import type { GardenSpace, JudgedCandidate, Task, TaskCandidate } from '@trellis/domain';
import {
  generateCandidates,
  saidNotYetOnThePhone,
  settledOnThePhone,
  validateCandidates,
  type GenerationContext,
  type PhoneAnswer,
} from '@trellis/task-engine';

import type { CropFault } from '../read/space.js';
import { revalidate, supersededTasks, type Cancellation } from './revalidate.js';

export interface DayJudgment {
  readonly candidates: readonly TaskCandidate[];
  readonly proposed: readonly Cancellation[];
  readonly judged: readonly JudgedCandidate[];
  readonly validated: readonly TaskCandidate[];
}

function tasksOfSoundCrops(
  space: GardenSpace,
  openTasks: readonly Task[],
  skipped: readonly CropFault[],
): readonly Task[] {
  const lost = new Set(skipped.map((fault) => fault.slug));
  const unread = new Set(
    space.plantings.filter((row) => lost.has(row.crop_slug)).map((row) => row.id),
  );
  return openTasks.filter((task) => task.planting_id === null || !unread.has(task.planting_id));
}

export function isStillOpen(cancelled: readonly Cancellation[]): (task: Task) => boolean {
  const gone = new Set(cancelled.map((cancellation) => cancellation.task.id));
  return (task) => !gone.has(task.id);
}

// decisions/0050: what a task the phone answered is spared.
export function judgeTheDay(
  context: GenerationContext,
  answers: readonly PhoneAnswer[],
  skipped: readonly CropFault[],
): DayJudgment {
  const settled = settledOnThePhone(context.space, context.openTasks, answers);
  const notYet = saidNotYetOnThePhone(context.space, context.openTasks, answers);
  const { candidates, held } = generateCandidates({ ...context, answered: settled, notYet });
  const unsettled = context.openTasks.filter((task) => !settled.has(task.id));

  const proposed = revalidate(
    context.space,
    tasksOfSoundCrops(context.space, unsettled, skipped),
    candidates,
    held,
    context.forecast,
    context.at,
    context.today,
  );

  const { judged, validated } = validateCandidates(
    {
      ...context,
      answered: settled,
      notYet,
      openTasks: context.openTasks.filter(isStillOpen(proposed)),
    },
    candidates,
    supersededTasks(proposed),
  );
  return { candidates, proposed, judged, validated };
}
