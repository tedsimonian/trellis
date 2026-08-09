/**
 * Calendar dates, as the gardener's own day rather than as an instant.
 *
 * Two clocks meet here and the meeting has to be deliberate. The engine places
 * every window on a UTC day boundary, because that is what makes a season
 * replayable, and `data/fixtures/weather` keys its rows on the garden's own
 * calendar dates. The phone, meanwhile, knows what day it is where it is
 * standing. So the app reads the device's calendar date to decide which day of
 * the season to show, and does every comparison after that against the season's
 * own UTC day boundaries.
 *
 * The device's timezone stands in for the garden's, because the gardener is
 * standing in the garden holding the phone. The account will carry a timezone of
 * its own once there is a row to keep it in, and this is the one place that has
 * to change when it does.
 */

/**
 * The three-letter weekday names, in the order `Date.getUTCDay` returns them.
 *
 * Written out rather than read from `Intl`, which Hermes does not ship on every
 * platform and which would make the header untestable off a device. The product
 * is English-only until it says otherwise, and the day it is not, this is the
 * one list that moves.
 */
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** The same days spelled out, which is how a sentence names one. */
const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** The month names, in the order `Date.getUTCMonth` returns them. */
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

/** How many digits a month or a day takes in an ISO calendar date. */
const ISO_FIELD_WIDTH = 2;

/** Milliseconds in one day, for counting whole days between two calendar dates. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** Milliseconds in one hour, for reading a wall clock's time of day. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** Milliseconds in one minute. */
const MILLISECONDS_PER_MINUTE = 60 * 1000;

/** Milliseconds in one second. */
const MILLISECONDS_PER_SECOND = 1000;

/** A calendar date, as the three numbers a person reads off it. */
interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** Splits a `YYYY-MM-DD` string, which is the form every seeded day is keyed on. */
function partsOf(date: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(date);
  if (match === null) return null;
  const [, year = '', month = '', day = ''] = match;
  return { year: Number(year), month: Number(month), day: Number(day) };
}

/** The instant a `YYYY-MM-DD` string names, on the UTC boundary the engine uses. */
function utcMidnight(date: string): Date | null {
  const parts = partsOf(date);
  return parts === null ? null : new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

/**
 * The calendar date the phone thinks it is, from an instant it read off its own
 * clock.
 *
 * @param instant - The instant, read once at the edge of the app.
 * @returns The local date in `YYYY-MM-DD` form.
 */
export function deviceDateOf(instant: Date): string {
  const month = String(instant.getMonth() + 1).padStart(ISO_FIELD_WIDTH, '0');
  const day = String(instant.getDate()).padStart(ISO_FIELD_WIDTH, '0');
  return `${String(instant.getFullYear())}-${month}-${day}`;
}

/**
 * The calendar date an engine-produced instant sits on.
 *
 * Every window the engine writes is placed on a UTC day boundary, so a window's
 * own date is its UTC date and never the device's.
 *
 * @param instant - A window start or end.
 * @returns The date in `YYYY-MM-DD` form.
 */
export function windowDateOf(instant: Date): string {
  return instant.toISOString().slice(0, 'YYYY-MM-DD'.length);
}

/**
 * The instant to evaluate a day at: the day being shown, at the time of day it
 * is now.
 *
 * The season's days are UTC-bounded and the gardener's clock is not, so one of
 * the two has to be translated. Translating the clock is the right way round: a
 * window state is about how much of the day has gone, and that is what the phone
 * knows. It also means the notch on a window bar advances through the morning
 * rather than jumping at a boundary in another hemisphere.
 *
 * @param date - The day being shown, in `YYYY-MM-DD` form.
 * @param clock - The instant the phone read off its own clock.
 * @returns The instant inside that day, or null when the date is not a date.
 */
export function instantWithinDay(date: string, clock: Date): Date | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  const timeOfDay =
    clock.getHours() * MILLISECONDS_PER_HOUR +
    clock.getMinutes() * MILLISECONDS_PER_MINUTE +
    clock.getSeconds() * MILLISECONDS_PER_SECOND;
  return new Date(start.getTime() + timeOfDay);
}

/**
 * The span one day of the season covers, on the boundaries the engine uses.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The first instant of that day and the first instant of the next, or null.
 */
export function dayBounds(date: string): { readonly from: Date; readonly to: Date } | null {
  const start = utcMidnight(date);
  return start === null
    ? null
    : { from: start, to: new Date(start.getTime() + MILLISECONDS_PER_DAY) };
}

/**
 * Whole days from one calendar date to another.
 *
 * @param from - The earlier date, in `YYYY-MM-DD` form.
 * @param to - The later date, in the same form.
 * @returns The signed count of days, or null when either string is not a date.
 */
export function daysBetween(from: string, to: string): number | null {
  const start = utcMidnight(from);
  const end = utcMidnight(to);
  if (start === null || end === null) return null;
  return Math.round((end.getTime() - start.getTime()) / MILLISECONDS_PER_DAY);
}

/**
 * A date as a window bar's ends state it: the weekday and the day.
 *
 * `Mon 13`, which is the form the window bar draws at each end of its track.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The weekday and day, or the string unchanged when it is not a date.
 */
export function shortDate(date: string): string {
  const parts = partsOf(date);
  const instant = utcMidnight(date);
  if (parts === null || instant === null) return date;
  return `${WEEKDAY_SHORT[instant.getUTCDay()] ?? ''} ${String(parts.day)}`;
}

/**
 * A date as the header states it: the weekday, the day and the month.
 *
 * `Mon 13 April`, which is what the design system's date header draws. No year,
 * because the header is about where you are in a season rather than about which
 * season it is.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The date in words, or the string unchanged when it is not a date.
 */
export function longDate(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return `${shortDate(date)} ${MONTH_NAMES[parts.month - 1] ?? ''}`;
}

/**
 * A date as a sentence names it: the weekday alone.
 *
 * `Thursday`, which is how the next dated thing is named on the quiet day and on
 * the finished state, because both are inside the same week.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The weekday, or the string unchanged when it is not a date.
 */
export function weekdayName(date: string): string {
  const instant = utcMidnight(date);
  return instant === null ? date : (WEEKDAY_LONG[instant.getUTCDay()] ?? date);
}
