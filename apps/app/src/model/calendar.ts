import {
  clockStyleOf,
  dateOrderOf,
  dayAndShortMonth as dayAndShortMonthInOrder,
  shortYear,
  WEEKDAY_NAMES,
  yearOf,
  type CalendarDay,
  type ClockStyle,
  type DateOrder,
  type MonthKey,
  type UnbrandedInstant,
  MILLISECONDS_PER_DAY,
  DAYS_PER_WEEK,
  NO_BREAK_SPACE,
} from '@trellis/domain';
import type { z } from 'zod';

export type DeviceInstant = Date & z.$brand<'DeviceInstant'>;

export const DEVICE_DATE_ORDER: DateOrder = dateOrderOf();

export const DEVICE_CLOCK_STYLE: ClockStyle = clockStyleOf();

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAY_LONG = WEEKDAY_NAMES;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const ISO_FIELD_WIDTH = 2;

const MONTH_KEY_LENGTH = 'YYYY-MM'.length;

interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

function partsOf(date: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(date);
  if (match === null) return null;
  const [, year = '', month = '', day = ''] = match;
  return { year: Number(year), month: Number(month), day: Number(day) };
}

function utcMidnight(date: CalendarDay): Date | null {
  const parts = partsOf(date);
  return parts === null ? null : new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export function dayStartOf(date: CalendarDay): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/**
 * Reads the day the gardener is on from a reading of the phone's clock, in the phone's own zone. A
 * window's instant is refused by type: its day read here would move with the phone's offset.
 */
export function deviceDateOf(instant: DeviceInstant): CalendarDay {
  const month = String(instant.getMonth() + 1).padStart(ISO_FIELD_WIDTH, '0');
  const day = String(instant.getDate()).padStart(ISO_FIELD_WIDTH, '0');
  return `${String(instant.getFullYear())}-${month}-${day}` as CalendarDay;
}

/**
 * Measures the time to the phone's next local midnight through the local `Date` constructor, which
 * carries a daylight-saving shift, so a local day of 23 or 25 hours is counted right.
 */
export function millisecondsUntilNextDeviceDay(instant: Date): number {
  const nextDay = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() + 1);
  return nextDay.getTime() - instant.getTime();
}

/**
 * Reads the UTC day of a window instant. A reading of the phone's clock is refused by type, since its
 * UTC day is yesterday on a Seoul morning, and so is a window's exclusive end, whose day to act by is
 * `lastUsableDate`.
 */
export function windowDateOf(instant: UnbrandedInstant): CalendarDay {
  return instant.toISOString().slice(0, 'YYYY-MM-DD'.length) as CalendarDay;
}

function deviceDayStartOf(instant: Date): Date {
  return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate());
}

function elapsedShareOfDeviceDay(instant: Date): number {
  const start = deviceDayStartOf(instant);
  const length = millisecondsUntilNextDeviceDay(start);
  if (length <= 0) return 0;
  return (instant.getTime() - start.getTime()) / length;
}

function instantWithinDay(date: CalendarDay, clock: Date): Date | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  const through = Math.round(elapsedShareOfDeviceDay(clock) * MILLISECONDS_PER_DAY);
  return new Date(start.getTime() + through);
}

export function dayBounds(date: CalendarDay): { readonly from: Date; readonly to: Date } | null {
  const start = utcMidnight(date);
  return start === null
    ? null
    : { from: start, to: new Date(start.getTime() + MILLISECONDS_PER_DAY) };
}

export function instantOn(date: CalendarDay, clock: Date): Date {
  return instantWithinDay(date, clock) ?? clock;
}

export function daysBetween(from: CalendarDay, to: CalendarDay): number | null {
  const start = utcMidnight(from);
  const end = utcMidnight(to);
  if (start === null || end === null) return null;
  return Math.round((end.getTime() - start.getTime()) / MILLISECONDS_PER_DAY);
}

export function dayOfMonth(date: CalendarDay): string {
  const day = partsOf(date)?.day ?? null;
  return day === null ? date : String(day);
}

export function shortWeekdayName(date: CalendarDay): string {
  const instant = utcMidnight(date);
  return instant === null ? date : (WEEKDAY_SHORT[instant.getUTCDay()] ?? date);
}

export function monthName(date: CalendarDay): string {
  const parts = partsOf(date);
  return parts === null ? date : (MONTH_NAMES[parts.month - 1] ?? date);
}

export function monthNameWithYear(date: CalendarDay): string {
  const year = yearOf(date);
  return year === null ? date : `${monthName(date)} ${year}`;
}

export function crossesAYear(dates: readonly CalendarDay[]): boolean {
  const years = new Set(dates.map(yearOf).filter((year): year is string => year !== null));
  return years.size > 1;
}

export { shortYear, yearOf };

export function monthKey(date: CalendarDay): MonthKey {
  return date.slice(0, MONTH_KEY_LENGTH) as MonthKey;
}

function inDeviceOrder(day: number, month: string): string {
  return DEVICE_DATE_ORDER === 'month_first'
    ? `${month}${NO_BREAK_SPACE}${String(day)}`
    : `${String(day)}${NO_BREAK_SPACE}${month}`;
}

export function dayAndMonth(date: CalendarDay): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return inDeviceOrder(parts.day, MONTH_NAMES[parts.month - 1] ?? '');
}

export function dayMonthAndYear(date: CalendarDay): string {
  const year = yearOf(date);
  if (year === null) return date;
  return DEVICE_DATE_ORDER === 'month_first'
    ? `${dayAndMonth(date)}, ${year}`
    : `${dayAndMonth(date)} ${year}`;
}

export function calendarDayAndShortMonth(date: string): string {
  return dayAndShortMonthInOrder(date, DEVICE_DATE_ORDER);
}

const ORDINAL_SUFFIXES = ['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'] as const;

const TEENS_FROM = 11;
const TEENS_TO = 13;

export function ordinalDay(date: CalendarDay): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  const day = parts.day;
  const teen = day % 100 >= TEENS_FROM && day % 100 <= TEENS_TO;
  const suffix = teen ? 'th' : (ORDINAL_SUFFIXES[day % 10] ?? 'th');
  return `${String(day)}${suffix}`;
}

export function addCalendarDays(date: CalendarDay, days: number): CalendarDay | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  return windowDateOf(new Date(start.getTime() + days * MILLISECONDS_PER_DAY));
}

export function monthKeyAfter(key: MonthKey, months: number): MonthKey {
  const parts = partsOf(`${key}-01`);
  if (parts === null) return key;
  const moved = new Date(Date.UTC(parts.year, parts.month - 1 + months, 1));
  return monthKey(windowDateOf(moved));
}

function withWeekday(weekday: string, date: string): string {
  return DEVICE_DATE_ORDER === 'month_first' ? `${weekday}, ${date}` : `${weekday} ${date}`;
}

export function longDate(date: CalendarDay): string {
  const instant = utcMidnight(date);
  if (instant === null) return date;
  return withWeekday(WEEKDAY_SHORT[instant.getUTCDay()] ?? '', dayAndMonth(date));
}

export function calendarWeekdayName(date: CalendarDay): string {
  const instant = utcMidnight(date);
  return instant === null ? date : (WEEKDAY_LONG[instant.getUTCDay()] ?? date);
}

export function weekdayAndDate(date: CalendarDay): string {
  return withWeekday(calendarWeekdayName(date), dayAndMonth(date));
}

const ONE_DAY_BEFORE = 1;

function relativeDayWord(days: number): string | null {
  if (days === 0) return 'today';
  return days === ONE_DAY_BEFORE ? 'yesterday' : null;
}

export function nearDayName(date: CalendarDay, from: CalendarDay): string {
  const days = daysBetween(date, from);
  if (days === null) return date;
  return (
    relativeDayWord(days) ??
    (Math.abs(days) < DAYS_PER_WEEK ? calendarWeekdayName(date) : calendarDayAndShortMonth(date))
  );
}

export function dateOfDayOfYear(reference: CalendarDay, day: number): CalendarDay | null {
  const parts = partsOf(reference);
  if (parts === null) return null;
  return windowDateOf(new Date(Date.UTC(parts.year, 0, day)));
}

export function calendarDayOfYear(date: CalendarDay): number | null {
  const parts = partsOf(date);
  const instant = utcMidnight(date);
  if (parts === null || instant === null) return null;
  const yearStart = Date.UTC(parts.year, 0, 1);
  return Math.round((instant.getTime() - yearStart) / MILLISECONDS_PER_DAY) + 1;
}
