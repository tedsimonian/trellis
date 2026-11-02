import { calendarDaySchema, type CalendarDay } from '@trellis/domain';
import { z } from 'zod';

import { daysBetween } from '../model/calendar';

export interface SetupCardRecord {
  readonly firstShownOn: CalendarDay;
  readonly hidden: boolean;
  readonly unanswered: readonly string[];
}

const DAYS_ON_TASKS = 7;

const setupCardSchema = z.object({
  firstShownOn: calendarDaySchema,
  hidden: z.boolean(),
  unanswered: z.array(z.string()),
});

export function setupCardFrom(stored: unknown): SetupCardRecord | null {
  const parsed = setupCardSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

export function openingSetupCard(
  previous: SetupCardRecord | null,
  unanswered: readonly string[],
  today: CalendarDay,
): SetupCardRecord {
  const known = new Set(previous?.unanswered);
  if (previous === null || unanswered.some((id) => !known.has(id))) {
    return { firstShownOn: today, hidden: false, unanswered };
  }
  if (unanswered.length === previous.unanswered.length) return previous;
  return { ...previous, unanswered };
}

export function hiddenSetupCard(record: SetupCardRecord): SetupCardRecord {
  return record.hidden ? record : { ...record, hidden: true };
}

function setupCardIsRecent(record: SetupCardRecord, today: CalendarDay): boolean {
  return (daysBetween(record.firstShownOn, today) ?? 0) < DAYS_ON_TASKS;
}

export function setupCardIsOnTasks(record: SetupCardRecord, today: CalendarDay): boolean {
  return !record.hidden && setupCardIsRecent(record, today);
}

export function setupCardIsSettled(
  record: SetupCardRecord,
  today: CalendarDay,
  unansweredNow: number,
): boolean {
  return setupCardIsRecent(record, today) && (record.hidden || unansweredNow === 0);
}
