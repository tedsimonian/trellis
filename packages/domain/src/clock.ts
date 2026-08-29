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
 * The instant a deadline named as a day runs out, which is the midnight after it.
 *
 * The companion of `lastUsableDate`, and the inverse of it. That function takes
 * a window's exclusive end instant and answers the day a gardener is told;
 * this takes a day the product has named as a deadline and answers the instant
 * it stops being true. Between them the same day means the same thing whichever
 * end it is read from.
 *
 * Every deadline in this product that is stated as a day is inclusive of the
 * whole of that day: a sowing window closing on 30 August is open all day on
 * 30 August, which is what `windowWithinBand` in the task engine already says
 * about the band it clamps a card to.
 *
 * Read in UTC, because that is the zone every one of those days is placed in:
 * `parseIsoDate` and `addDays` put a day at midnight UTC, and the engine's own
 * windows sit on UTC day boundaries so that a season can be replayed.
 *
 * @param lastDay - The last day the thing is still true, at UTC midnight.
 * @returns The instant it stops being true, which is the next UTC midnight.
 */
export function endOfLastDay(lastDay: Date): Date {
  return addDays(lastDay, 1);
}

/**
 * Whether a deadline named as a day has already gone at this instant.
 *
 * **A day compared against an instant is the off-by-one this exists to end.**
 * A deadline is stored as the midnight that *starts* its own last day, so
 * `at > lastDay` is true from one millisecond past that midnight and calls the
 * whole of the last day gone. It only ever read correctly where the caller
 * happened to hold a midnight of its own, which is why the season replay agreed
 * and every reader holding a real clock did not: on 30 August 2027 the plan
 * sowed a Minneapolis radish and the crop shortlist, asked at any time of day,
 * said there was nothing left to sow this year.
 *
 * **So `at` is the day the caller is standing on, at its own midnight, and
 * never a real instant.** Both sides of the comparison are labels: `lastDay`
 * was placed at a UTC midnight and so must the day being asked about be, or the
 * answer moves with the caller's own offset from UTC. `passDay` in
 * `@trellis/task-engine` is what states it for the generator, and every app
 * caller reads `dayStartOf(deviceDateOf(clock))` for the same reason. A caller
 * that hands over the wall clock instead calls the whole of the gardener's own
 * closing day gone from their evening onward, everywhere west of UTC.
 *
 * @param lastDay - The last day the thing is still true, at UTC midnight.
 * @param at - The day being asked about, at its own UTC midnight.
 * @returns True once that day is over.
 */
export function lastDayHasPassed(lastDay: Date, at: Date): boolean {
  return at.getTime() >= endOfLastDay(lastDay).getTime();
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
 * The months in their three-letter form, in the order `Date.getUTCMonth`
 * returns them.
 *
 * Written out rather than read from `Intl` for the reason `WEEKDAY_NAMES` is,
 * and held here for the same reason too: the engine writes a date into a task
 * card's own words and the app draws one on a garden row, and two lists of
 * twelve words eventually stop agreeing.
 *
 * The product is English-only until it says otherwise, and the day it is not,
 * this is the one list that moves.
 */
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

/** Splits a `YYYY-MM-DD` string into the day and the month a person reads off it. */
function shortDateParts(date: string): { readonly month: number; readonly day: number } | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/u.exec(date);
  if (match === null) return null;
  const [, month = '', day = ''] = match;
  return { month: Number(month), day: Number(day) };
}

/**
 * A calendar date as a gardener writes one: the day and the short month.
 *
 * `19 Apr`. This is the form the product states a date in wherever it says one
 * to a gardener, and it is here rather than in the app because both sides of
 * the product say one. The app draws it on a garden row and in a status
 * kicker; the engine writes it into a task card's own body, its instructions
 * and its diary note, where the slot is filled once at generation and read on
 * whatever later day the card is still standing.
 *
 * Tolerant of a string that is not a date, because a slot value and a screen's
 * own stored day are both strings that may be anything, and a card that said
 * the wrong thing would be worse than one that said the raw value.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day and short month, or the string unchanged when it is not a date.
 */
export function dayAndShortMonth(date: string): string {
  const parts = shortDateParts(date);
  if (parts === null) return date;
  return `${String(parts.day)} ${MONTH_SHORT_NAMES[parts.month - 1] ?? ''}`;
}

/** How many characters a calendar year takes at the front of an ISO date. */
const YEAR_WIDTH = 4;

/** How many of them a year keeps once it is elided down to its last two. */
const ELIDED_YEAR_WIDTH = 2;

/**
 * The calendar year a date falls in.
 *
 * **An addition to this module's date vocabulary, and marked as one.** The forms
 * above are what the product states a date in and not one of them names a year,
 * because until now no surface could span one: a card, a window bar and a garden
 * row are all bounded to less than a year, so `19 Apr` could only ever be one
 * April.
 *
 * Two surfaces are not bounded that way. The season sheet groups a whole plan by
 * month and the diary's strip names every month the book holds, and both keep
 * days behind the current season, so both can draw `April` twice twelve months
 * apart with nothing to tell the two apart. The rule this settles is the one the
 * app already keeps one level down, that a weekday names a date only where the
 * surface is bounded to a week: a bare month names a month only where the
 * surface cannot span a year.
 *
 * It is here rather than in the app for the reason `MONTH_SHORT_NAMES` is: this
 * is where the product's date forms live, so the day a card has to name a year
 * it names the same one. The design system publishes no year form at all; see
 * `docs/design-requests/2026-08-25-a-month-that-crosses-a-year.md`.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The year, or null when the string is not a date.
 */
export function yearOf(date: string): string | null {
  return shortDateParts(date) === null ? null : date.slice(0, YEAR_WIDTH);
}

/**
 * The same year in its shortest honest form: `'26`.
 *
 * The abbreviated form beside `MONTH_SHORT_NAMES`, for a surface with room for a
 * year and not for four digits of one. The apostrophe is what carries the whole
 * of the meaning: a bare `26` under a month reads as the twenty-sixth of it, and
 * the diary draws exactly that stack in its own date margin one row below the
 * strip this form was written for.
 *
 * An addition to the vocabulary like `yearOf`, and staged in the same request.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The elided year, or null when the string is not a date.
 */
export function shortYear(date: string): string | null {
  const year = yearOf(date);
  return year === null ? null : `'${year.slice(YEAR_WIDTH - ELIDED_YEAR_WIDTH)}`;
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
