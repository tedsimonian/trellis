import type { Task } from '@trellis/domain';
import { familyOf, isHardeningCheckIn } from '@trellis/task-engine';

const FIRST_DAY_TEMPLATE_IDS: ReadonlySet<string> = new Set([
  'harden_off.first_day',
  'harden_off.first_day_bed',
]);

export function offersEveryDay(task: Task): boolean {
  return (
    familyOf(task.template_id) === 'harden_off' &&
    !FIRST_DAY_TEMPLATE_IDS.has(task.template_id) &&
    !isHardeningCheckIn(task.template_id)
  );
}
