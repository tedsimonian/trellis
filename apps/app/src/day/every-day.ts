import type { Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

const FIRST_DAY_TEMPLATE_ID = 'harden_off.first_day';

export function offersEveryDay(task: Task): boolean {
  return familyOf(task.template_id) === 'harden_off' && task.template_id !== FIRST_DAY_TEMPLATE_ID;
}
