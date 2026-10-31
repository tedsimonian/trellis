import { type CalendarDay, parseIsoDate } from '@trellis/domain';

export const TOO_LATE_TEMPLATE_ID = 'end_of_life.too_late';

export function plantingsToldTooLate(
  tasks: readonly {
    readonly template_id: string;
    readonly planting_id: string | null;
    readonly window_start: Date;
  }[],
  today: CalendarDay,
): ReadonlySet<string> {
  const year = parseIsoDate(today).getUTCFullYear();
  return new Set(
    tasks.flatMap((task) =>
      task.template_id === TOO_LATE_TEMPLATE_ID &&
      task.planting_id !== null &&
      task.window_start.getUTCFullYear() === year
        ? [task.planting_id]
        : [],
    ),
  );
}
