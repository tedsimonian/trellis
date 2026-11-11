import type { Task } from '@trellis/domain';
import { familyOf, isHardeningCheckIn, templateIdOf, type TemplateId } from '@trellis/task-engine';

const FIRST_DAY_TEMPLATE_IDS: ReadonlySet<string> = new Set<TemplateId>([
  'harden_off.first_day',
  'harden_off.first_day_bed',
  'harden_off.first_day_mixed',
  'harden_off.first_day_mixed_bed',
]);

export function offersEveryDay(task: Task): boolean {
  return (
    familyOf(templateIdOf(task)) === 'harden_off' &&
    !FIRST_DAY_TEMPLATE_IDS.has(task.template_id) &&
    !isHardeningCheckIn(task.template_id)
  );
}
