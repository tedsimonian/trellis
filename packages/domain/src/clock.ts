/**
 * A source of the current time.
 *
 * The engine never reads the wall clock. Plan section 16.2 is explicit about
 * why: a seasonal product can only be tested by replaying a season, and a
 * replay has to ask what the state was at a virtual time. Every function that
 * needs "now" takes it as an argument, and the one place that reads the real
 * clock is the process entry point.
 */
export interface Clock {
  /** The current instant. */
  now(): Date;
}

/**
 * A clock frozen at a supplied instant.
 *
 * @param instant - The instant every call to `now` should return.
 * @returns A clock that never advances.
 */
export function fixedClock(instant: Date): Clock {
  return { now: (): Date => new Date(instant.getTime()) };
}

/**
 * Parses a calendar date in `YYYY-MM-DD` form into the instant at which that
 * day begins in UTC.
 *
 * Used for command-line dates and for the day keys on curated and forecast
 * data. It rejects anything that is not exactly a calendar date, because a
 * partially parsed date silently shifts a whole season.
 *
 * @param value - A date in `YYYY-MM-DD` form.
 * @returns The instant at the start of that day in UTC.
 * @throws {Error} When the value is not a well-formed calendar date.
 */
export function parseIsoDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Expected a date in YYYY-MM-DD form, received "${value}"`);
  }
  const instant = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(instant.getTime())) {
    throw new Error(`"${value}" is not a real calendar date`);
  }
  return instant;
}

/**
 * Formats an instant as a `YYYY-MM-DD` UTC calendar date.
 *
 * @param instant - The instant to format.
 * @returns The UTC calendar date.
 */
export function formatIsoDate(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/** Milliseconds in one day, used for calendar arithmetic on UTC day boundaries. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Adds a whole number of days to an instant.
 *
 * All Trellis day arithmetic happens in UTC on dates that were parsed at
 * midnight UTC, so this never meets a daylight-saving transition.
 *
 * @param instant - The starting instant.
 * @param days - How many days to add. May be negative.
 * @returns The shifted instant.
 */
export function addDays(instant: Date, days: number): Date {
  return new Date(instant.getTime() + days * MILLISECONDS_PER_DAY);
}

/**
 * Counts whole days from one instant to another.
 *
 * @param from - The earlier instant.
 * @param to - The later instant.
 * @returns The signed difference in whole days, truncated toward zero.
 */
export function differenceInDays(from: Date, to: Date): number {
  return Math.trunc((to.getTime() - from.getTime()) / MILLISECONDS_PER_DAY);
}

/**
 * The weekdays spelled out, in the order `Date.getUTCDay` returns them.
 *
 * Written out rather than read from `Intl`, which Hermes does not ship on every
 * platform, and held here rather than in each reader because two lists of seven
 * words eventually stop agreeing. The engine names a frost's own night from it
 * and the app's calendar spells a date's weekday from it, which are the same
 * seven words said on two sides of one product.
 *
 * The product is English-only until it says otherwise, and the day it is not,
 * this is the one list that moves.
 */
export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/**
 * The weekday an instant falls on in UTC, spelled out.
 *
 * UTC because every date the engine reasons about is a UTC calendar date: a
 * forecast row, a window bound and a planting date are all placed on that
 * boundary, so reading a weekday off the running machine's own offset would
 * name a different day on half the planet.
 *
 * @param instant - The instant whose UTC weekday is wanted.
 * @returns The weekday, spelled out.
 */
export function weekdayName(instant: Date): string {
  // `getUTCDay` is 0 to 6 and the list has seven entries, so the fallback is
  // unreachable and exists only because `noUncheckedIndexedAccess` is on.
  return WEEKDAY_NAMES[instant.getUTCDay()] ?? WEEKDAY_NAMES[0];
}

/**
 * Returns the day of the year, counting 1 January as day 1.
 *
 * Frost bands are stored as day-of-year rather than as dates, because a band is
 * a property of a place and not of a particular year.
 *
 * @param instant - The instant whose UTC day of year is wanted.
 * @returns The day of year, 1 to 366.
 */
export function dayOfYear(instant: Date): number {
  const startOfYear = Date.UTC(instant.getUTCFullYear(), 0, 1);
  const startOfDay = Date.UTC(
    instant.getUTCFullYear(),
    instant.getUTCMonth(),
    instant.getUTCDate(),
  );
  return Math.round((startOfDay - startOfYear) / MILLISECONDS_PER_DAY) + 1;
}

/**
 * Converts a day of the year into a calendar date in the supplied year.
 *
 * @param year - The calendar year to place the day in.
 * @param day - The day of year, 1 to 366.
 * @returns The instant at the start of that day in UTC.
 */
export function fromDayOfYear(year: number, day: number): Date {
  return new Date(Date.UTC(year, 0, 1) + (day - 1) * MILLISECONDS_PER_DAY);
}
