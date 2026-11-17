import { isCalendarDay, type CalendarDay } from './brands.js';

export function parseIsoDate(value: string): Date {
  if (!isCalendarDay(value)) {
    throw new Error(`Expected a date in YYYY-MM-DD form, received "${value}"`);
  }
  const instant = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(instant.getTime())) {
    throw new Error(`"${value}" is not a real calendar date`);
  }
  return instant;
}

const CALENDAR_DAY_LENGTH = 10;

export function formatIsoDate(instant: Date): CalendarDay {
  return instant.toISOString().slice(0, CALENDAR_DAY_LENGTH) as CalendarDay;
}

export const MILLISECONDS_PER_MINUTE = 60_000;

export const MINUTES_PER_HOUR = 60;

export const HOURS_PER_DAY = 24;

export const DAYS_PER_WEEK = 7;

export const MILLISECONDS_PER_HOUR = MINUTES_PER_HOUR * MILLISECONDS_PER_MINUTE;

export const MILLISECONDS_PER_DAY = HOURS_PER_DAY * MILLISECONDS_PER_HOUR;

/**
 * Moves a day by whole days. Every date here sits at UTC midnight, so adding a fixed number of
 * milliseconds never meets a daylight-saving transition.
 */
export function addDays(instant: Date, days: number): Date {
  return new Date(instant.getTime() + days * MILLISECONDS_PER_DAY);
}

export function differenceInDays(from: Date, to: Date): number {
  return Math.trunc((to.getTime() - from.getTime()) / MILLISECONDS_PER_DAY);
}

export function endOfLastDay(lastDay: Date): Date {
  return addDays(lastDay, 1);
}

/**
 * Reports whether a last day is over.
 *
 * @param lastDay - A day at its own UTC midnight, never a wall-clock instant.
 * @param at - Also a day at its own UTC midnight, or the answer moves with the caller's offset from
 * UTC.
 */
export function lastDayHasPassed(lastDay: Date, at: Date): boolean {
  return at.getTime() >= endOfLastDay(lastDay).getTime();
}

// Hermes does not ship Intl on every platform, so the weekday names are written out rather than read from it.
export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function weekdayName(instant: Date): string {
  return WEEKDAY_NAMES[instant.getUTCDay()] ?? WEEKDAY_NAMES[0];
}

// Hermes does not ship Intl on every platform, so the month names are written out rather than read from it.
export const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function shortDateParts(date: string): { readonly month: number; readonly day: number } | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/u.exec(date);
  if (match === null) return null;
  const [, month = '', day = ''] = match;
  return { month: Number(month), day: Number(day) };
}

export type DateOrder = 'month_first' | 'day_first';

export type ClockStyle = 'twelve_hour' | 'twenty_four_hour';

const PROBE_MONTH = 12;
const PROBE_DAY = 31;
const PROBE_HOUR = 13;

// Local time on purpose, so the probe reads back as the same day and hour in any zone without the `timeZone` option.
const LOCAL_TIME_PROBE = new Date(2001, PROBE_MONTH - 1, PROBE_DAY, PROBE_HOUR);

/**
 * Writes the probe moment through Intl, or nothing where Intl cannot format it, which reads as the
 * US: month first and a 12-hour clock. The probe is in local time, so it reads back as the same day
 * and hour in any zone without the `timeZone` option.
 */
function probeWritten(locale: string | undefined, options: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(locale, options).format(LOCAL_TIME_PROBE);
  } catch {
    return '';
  }
}

export function dateOrderOf(locale?: string): DateOrder {
  const written = probeWritten(locale, { month: 'numeric', day: 'numeric' });
  const day = written.indexOf(String(PROBE_DAY));
  const month = written.indexOf(String(PROBE_MONTH));
  return day !== -1 && month !== -1 && day < month ? 'day_first' : 'month_first';
}

export function clockStyleOf(locale?: string): ClockStyle {
  const written = probeWritten(locale, { hour: 'numeric' });
  return written.includes(String(PROBE_HOUR)) ? 'twenty_four_hour' : 'twelve_hour';
}

export const NO_BREAK_SPACE = '\u00A0';

export function dayAndShortMonth(date: string, order: DateOrder): string {
  const parts = shortDateParts(date);
  if (parts === null) return date;
  const day = String(parts.day);
  const month = MONTH_SHORT_NAMES[parts.month - 1] ?? '';
  return order === 'month_first'
    ? `${month}${NO_BREAK_SPACE}${day}`
    : `${day}${NO_BREAK_SPACE}${month}`;
}

const YEAR_WIDTH = 4;

const ELIDED_YEAR_WIDTH = 2;

export function yearOf(date: string): string | null {
  return shortDateParts(date) === null ? null : date.slice(0, YEAR_WIDTH);
}

export function shortYear(date: string): string | null {
  const year = yearOf(date);
  return year === null ? null : `'${year.slice(YEAR_WIDTH - ELIDED_YEAR_WIDTH)}`;
}

export function dayOfYear(instant: Date): number {
  const startOfYear = Date.UTC(instant.getUTCFullYear(), 0, 1);
  const startOfDay = Date.UTC(
    instant.getUTCFullYear(),
    instant.getUTCMonth(),
    instant.getUTCDate(),
  );
  return Math.round((startOfDay - startOfYear) / MILLISECONDS_PER_DAY) + 1;
}

export function fromDayOfYear(year: number, day: number): Date {
  return new Date(Date.UTC(year, 0, 1) + (day - 1) * MILLISECONDS_PER_DAY);
}
