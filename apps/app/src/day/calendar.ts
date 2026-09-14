import {
  dayAndShortMonth,
  MONTH_SHORT_NAMES,
  shortYear,
  WEEKDAY_NAMES,
  yearOf,
} from '@trellis/domain';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAY_LONG = WEEKDAY_NAMES;

const MONTH_SHORT = MONTH_SHORT_NAMES;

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

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

const DAYS_PER_WEEK = 7;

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

function utcMidnight(date: string): Date | null {
  const parts = partsOf(date);
  return parts === null ? null : new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export function dayStartOf(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function deviceDateOf(instant: Date): string {
  const month = String(instant.getMonth() + 1).padStart(ISO_FIELD_WIDTH, '0');
  const day = String(instant.getDate()).padStart(ISO_FIELD_WIDTH, '0');
  return `${String(instant.getFullYear())}-${month}-${day}`;
}

export function millisecondsUntilNextDeviceDay(instant: Date): number {
  // The local `Date` constructor carries the daylight-saving shift, so a local day is
  // not always the same length.
  const nextDay = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() + 1);
  return nextDay.getTime() - instant.getTime();
}

export function windowDateOf(instant: Date): string {
  return instant.toISOString().slice(0, 'YYYY-MM-DD'.length);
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

function instantWithinDay(date: string, clock: Date): Date | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  const through = Math.round(elapsedShareOfDeviceDay(clock) * MILLISECONDS_PER_DAY);
  return new Date(start.getTime() + through);
}

export function dayBounds(date: string): { readonly from: Date; readonly to: Date } | null {
  const start = utcMidnight(date);
  return start === null
    ? null
    : { from: start, to: new Date(start.getTime() + MILLISECONDS_PER_DAY) };
}

export function instantOn(date: string, clock: Date): Date {
  return instantWithinDay(date, clock) ?? clock;
}

export function daysBetween(from: string, to: string): number | null {
  const start = utcMidnight(from);
  const end = utcMidnight(to);
  if (start === null || end === null) return null;
  return Math.round((end.getTime() - start.getTime()) / MILLISECONDS_PER_DAY);
}

export function dayOfMonthNumber(date: string): number | null {
  return partsOf(date)?.day ?? null;
}

export function dayOfMonth(date: string): string {
  const day = dayOfMonthNumber(date);
  return day === null ? date : String(day);
}

export function shortWeekdayName(date: string): string {
  const instant = utcMidnight(date);
  return instant === null ? date : (WEEKDAY_SHORT[instant.getUTCDay()] ?? date);
}

export function monthName(date: string): string {
  const parts = partsOf(date);
  return parts === null ? date : (MONTH_NAMES[parts.month - 1] ?? date);
}

export function monthNameWithYear(date: string): string {
  const year = yearOf(date);
  return year === null ? date : `${monthName(date)} ${year}`;
}

export function crossesAYear(dates: readonly string[]): boolean {
  const years = new Set(dates.map(yearOf).filter((year): year is string => year !== null));
  return years.size > 1;
}

export { shortYear, yearOf };

const MONTHS_PER_YEAR = 12;

export function monthAfter(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return MONTH_NAMES[parts.month % MONTHS_PER_YEAR] ?? date;
}

export function monthKey(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return `${String(parts.year)}-${String(parts.month).padStart(ISO_FIELD_WIDTH, '0')}`;
}

export function dayAndMonth(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return `${String(parts.day)} ${MONTH_NAMES[parts.month - 1] ?? ''}`;
}

export { dayAndShortMonth };

const ORDINAL_SUFFIXES = ['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'] as const;

const TEENS_FROM = 11;
const TEENS_TO = 13;

export function ordinalDay(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  const day = parts.day;
  const teen = day % 100 >= TEENS_FROM && day % 100 <= TEENS_TO;
  const suffix = teen ? 'th' : (ORDINAL_SUFFIXES[day % 10] ?? 'th');
  return `${String(day)}${suffix}`;
}

export function addDays(date: string, days: number): string | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  return windowDateOf(new Date(start.getTime() + days * MILLISECONDS_PER_DAY));
}

export function monthKeyAfter(key: string, months: number): string {
  const parts = partsOf(`${key}-01`);
  if (parts === null) return key;
  // `Date.UTC` normalises a month index past either end of the year.
  const moved = new Date(Date.UTC(parts.year, parts.month - 1 + months, 1));
  return monthKey(windowDateOf(moved));
}

export function shortDate(date: string): string {
  const parts = partsOf(date);
  const instant = utcMidnight(date);
  if (parts === null || instant === null) return date;
  return `${WEEKDAY_SHORT[instant.getUTCDay()] ?? ''} ${String(parts.day)}`;
}

export function longDate(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return `${shortDate(date)} ${MONTH_NAMES[parts.month - 1] ?? ''}`;
}

export function weekdayName(date: string): string {
  const instant = utcMidnight(date);
  return instant === null ? date : (WEEKDAY_LONG[instant.getUTCDay()] ?? date);
}

export function nearDayName(date: string, from: string): string {
  const days = daysBetween(date, from);
  if (days === null) return date;
  return Math.abs(days) < DAYS_PER_WEEK ? weekdayName(date) : dayAndShortMonth(date);
}

export function shortMonthName(date: string): string {
  const parts = partsOf(date);
  return parts === null ? date : (MONTH_SHORT[parts.month - 1] ?? date);
}

export function monthsApart(from: string, to: string): number | null {
  const start = partsOf(from);
  const end = partsOf(to);
  if (start === null || end === null) return null;
  return (end.year - start.year) * MONTHS_PER_YEAR + (end.month - start.month);
}

export function mondayOfWeek(date: string): string {
  const instant = utcMidnight(date);
  if (instant === null) return date;
  // `getUTCDay` counts from Sunday.
  const sinceMonday = (instant.getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
  return addDays(date, -sinceMonday) ?? date;
}

export function dateOfDayOfYear(reference: string, day: number): string | null {
  const parts = partsOf(reference);
  if (parts === null) return null;
  // `Date.UTC` normalises a day number past the end of January, which is what carries
  // that year's own February.
  return windowDateOf(new Date(Date.UTC(parts.year, 0, day)));
}

export function dayOfYear(date: string): number | null {
  const parts = partsOf(date);
  const instant = utcMidnight(date);
  if (parts === null || instant === null) return null;
  const yearStart = Date.UTC(parts.year, 0, 1);
  return Math.round((instant.getTime() - yearStart) / MILLISECONDS_PER_DAY) + 1;
}
