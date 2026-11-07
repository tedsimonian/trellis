import type { Task } from '@trellis/domain';
import { familyOf, templateIdOf, TOO_LATE_TEMPLATE_ID } from '@trellis/task-engine';

import type { Removal } from '../model/what-goes';

export function asksIfFinished(task: Task | null): boolean {
  return (
    task !== null &&
    task.template_id !== TOO_LATE_TEMPLATE_ID &&
    familyOf(templateIdOf(task)) === 'end_of_life'
  );
}

export function endsThePlanting(task: Task): boolean {
  return task.template_id === TOO_LATE_TEMPLATE_ID;
}

export function takingOutAfter(task: Task): Removal | null {
  if (task.planting_id === null) return null;
  return { kind: 'planting', spaceId: task.garden_space_id, plantingId: task.planting_id };
}
