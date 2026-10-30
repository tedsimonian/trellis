import { calendarDaySchema, type CalendarDay } from '@trellis/domain';
import { z } from 'zod';

import { daysBetween } from '../model/calendar';

export interface SetupCardRecord {
  readonly firstShownOn: CalendarDay;
  readonly hidden: boolean;
}

const DAYS_ON_TASKS = 7;

const setupCardSchema = z.object({ firstShownOn: calendarDaySchema, hidden: z.boolean() });

export function setupCardFrom(stored: unknown): SetupCardRecord | null {
  const parsed = setupCardSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}

export function openingSetupCard(
  previous: SetupCardRecord | null,
  today: CalendarDay,
): SetupCardRecord {
  return previous ?? { firstShownOn: today, hidden: false };
}

export function hiddenSetupCard(record: SetupCardRecord): SetupCardRecord {
  return record.hidden ? record : { ...record, hidden: true };
}

export function setupCardIsOnTasks(record: SetupCardRecord, today: CalendarDay): boolean {
  if (record.hidden) return false;
  return (daysBetween(record.firstShownOn, today) ?? 0) < DAYS_ON_TASKS;
}
