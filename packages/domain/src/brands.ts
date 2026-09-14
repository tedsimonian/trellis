import { z } from 'zod';

export const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const calendarDaySchema = z.string().regex(CALENDAR_DAY_PATTERN).brand<'CalendarDay'>();

export type CalendarDay = z.infer<typeof calendarDaySchema>;

export function isCalendarDay(value: string): value is CalendarDay {
  return CALENDAR_DAY_PATTERN.test(value);
}

export function calendarDay(value: string): CalendarDay {
  if (!isCalendarDay(value)) {
    throw new Error(`Expected a calendar day in YYYY-MM-DD form, received "${value}".`);
  }
  return value;
}

export const MONTH_KEY_PATTERN = /^\d{4}-\d{2}$/;

export const monthKeySchema = z.string().regex(MONTH_KEY_PATTERN).brand<'MonthKey'>();

export type MonthKey = z.infer<typeof monthKeySchema>;

export function isMonthKey(value: string): value is MonthKey {
  return MONTH_KEY_PATTERN.test(value);
}

export function monthKeyOf(value: string): MonthKey {
  if (!isMonthKey(value)) {
    throw new Error(`Expected a month in YYYY-MM form, received "${value}".`);
  }
  return value;
}

export const positiveIntSchema = z.number().int().positive().brand<'PositiveInt'>();

export type PositiveInt = z.infer<typeof positiveIntSchema>;

export function isPositiveInt(value: number): value is PositiveInt {
  return Number.isInteger(value) && value > 0;
}

export function positiveInt(value: number): PositiveInt {
  if (!isPositiveInt(value)) {
    throw new Error(`Expected a whole number of one or more, received ${String(value)}.`);
  }
  return value;
}

export const unitIntervalSchema = z.number().min(0).max(1).brand<'UnitInterval'>();

export type UnitInterval = z.infer<typeof unitIntervalSchema>;

export function isUnitInterval(value: number): value is UnitInterval {
  return value >= 0 && value <= 1;
}

export function unitInterval(value: number): UnitInterval {
  if (!isUnitInterval(value)) {
    throw new Error(`Expected a share between nought and one, received ${String(value)}.`);
  }
  return value;
}

export function clampToUnitInterval(value: number): UnitInterval {
  if (Number.isNaN(value)) return 0 as UnitInterval;
  return Math.min(1, Math.max(0, value)) as UnitInterval;
}

export const FIRST_CLOCK_HOUR = 0;

export const LAST_CLOCK_HOUR = 23;

export const clockHourSchema = z
  .number()
  .int()
  .min(FIRST_CLOCK_HOUR)
  .max(LAST_CLOCK_HOUR)
  .brand<'ClockHour'>();

export type ClockHour = z.infer<typeof clockHourSchema>;

export function isClockHour(value: number): value is ClockHour {
  return Number.isInteger(value) && value >= FIRST_CLOCK_HOUR && value <= LAST_CLOCK_HOUR;
}

export function clockHour(value: number): ClockHour {
  if (!isClockHour(value)) {
    throw new Error(`Expected an hour of the clock face from 0 to 23, received ${String(value)}.`);
  }
  return value;
}
