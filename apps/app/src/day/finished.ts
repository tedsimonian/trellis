import type { Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import type { Removal } from '../removal/what-goes';

export function asksIfFinished(task: Task | null): boolean {
  return task !== null && familyOf(task.template_id) === 'end_of_life';
}

export function takingOutAfter(task: Task): Removal | null {
  if (task.planting_id === null) return null;
  return { kind: 'planting', spaceId: task.garden_space_id, plantingId: task.planting_id };
}
