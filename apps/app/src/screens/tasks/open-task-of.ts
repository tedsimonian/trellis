import type { Task } from '@trellis/domain';

import type { DayRow } from '../../day/listing';

export function openTaskOf(
  rows: readonly DayRow[],
  first: Task | null,
  chosen: string | null,
): Task | null {
  const picked = rows.find((row) => row.answer === null && row.task.id === chosen);
  return picked?.answer === null ? picked.task : first;
}
