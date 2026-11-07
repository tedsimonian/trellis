import type { Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

export function watchesFlowers(task: Task): boolean {
  return familyOf(task.template_id) === 'pollinate';
}
