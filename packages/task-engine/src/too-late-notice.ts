import { parseIsoDate, type Planting } from '@trellis/domain';

export const TOO_LATE_TEMPLATE_ID = 'end_of_life.too_late';

export function plantingsToldTooLate(
  tasks: readonly {
    readonly template_id: string;
    readonly planting_id: string | null;
    readonly window_start: Date;
  }[],
): ReadonlyMap<string, Date> {
  const told = new Map<string, Date>();
  for (const task of tasks) {
    if (task.template_id !== TOO_LATE_TEMPLATE_ID || task.planting_id === null) continue;
    const before = told.get(task.planting_id);
    if (before === undefined || before.getTime() < task.window_start.getTime()) {
      told.set(task.planting_id, task.window_start);
    }
  }
  return told;
}

export function stillToldTooLate(
  toldTooLate: ReadonlyMap<string, Date>,
  planting: Planting,
): boolean {
  const told = toldTooLate.get(planting.id);
  return told !== undefined && parseIsoDate(planting.stage_entered_on).getTime() <= told.getTime();
}
