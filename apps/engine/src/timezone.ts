/**
 * The garden's own calendar, which is not the same as the engine's.
 *
 * A pass runs in a data centre and a garden is somewhere else, so every date a
 * planting or a task is filed against is a calendar day in the garden's
 * timezone rather than in UTC. Getting this wrong moves a job by a day at the
 * two ends of the world and by nothing in between, which is the class of defect
 * that is found in production and never in a test written in one place.
 *
 * `Intl` is the whole of the implementation. The alternative is a timezone
 * table, and a hand-maintained one is wrong the next time a country moves its
 * clocks.
 */

/** The locale whose short date format is exactly `YYYY-MM-DD`. */
const ISO_DATE_LOCALE = 'en-CA';

/**
 * The calendar day an instant falls on, in a garden's own timezone.
 *
 * @param timeZone - The IANA timezone the garden's location carries.
 * @param at - The instant.
 * @returns The date, as `YYYY-MM-DD`.
 */
export function calendarDayIn(timeZone: string, at: Date): string {
  return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

/**
 * The hour of the local clock an instant falls in, in a garden's own timezone.
 *
 * The one thing the timezone bucket is decided on: a daily pass belongs to the
 * gardens whose own morning it is, and an hourly cron asks each of them this.
 *
 * @param timeZone - The IANA timezone the garden's location carries.
 * @param at - The instant.
 * @returns The hour, 0 to 23.
 */
export function localHourIn(timeZone: string, at: Date): number {
  const hour = new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  return Number.parseInt(hour, 10);
}

/** Milliseconds in one minute, for turning a timezone offset into an instant. */
const MILLISECONDS_PER_MINUTE = 60_000;

/** Milliseconds in one day, for the end of a day that has no clock change in it. */
const MILLISECONDS_PER_DAY = 24 * 60 * MILLISECONDS_PER_MINUTE;

/**
 * How many times the offset is re-read when locating local midnight.
 *
 * Twice. The offset at the instant the pass runs is not always the offset at
 * the start of that day, because a country may have moved its clocks between
 * the two, so the first answer is refined once against the offset at the
 * instant it found. A second refinement can never move it again: an offset
 * change is at most a few hours and the first pass already lands inside the
 * correct day.
 */
const OFFSET_PASSES = 2;

/** The offset from UTC, in minutes, that a timezone is on at a given instant. */
function offsetMinutesAt(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const held = new Map(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.parse(
    `${held.get('year') ?? ''}-${held.get('month') ?? ''}-${held.get('day') ?? ''}` +
      `T${held.get('hour') ?? ''}:${held.get('minute') ?? ''}:${held.get('second') ?? ''}Z`,
  );
  return (asUtc - at.getTime()) / MILLISECONDS_PER_MINUTE;
}

/** The two instants that bound a garden's own day. */
export interface DayBounds {
  readonly start: Date;
  readonly end: Date;
}

/**
 * The instants that bound the calendar day an instant falls in, in a garden's
 * own timezone.
 *
 * What the per-day release cap is counted over. A cap measured against midnight
 * UTC would reset in the middle of a Minneapolis afternoon, which is a bug
 * nobody in Europe would ever see.
 *
 * @param timeZone - The IANA timezone the garden's location carries.
 * @param at - The instant.
 * @returns The first instant of that day and the first instant of the next.
 */
export function zonedDayBounds(timeZone: string, at: Date): DayBounds {
  const midnightUtc = Date.parse(`${calendarDayIn(timeZone, at)}T00:00:00Z`);
  let start = new Date(midnightUtc);
  for (let pass = 0; pass < OFFSET_PASSES; pass += 1) {
    start = new Date(midnightUtc - offsetMinutesAt(timeZone, start) * MILLISECONDS_PER_MINUTE);
  }
  return { start, end: new Date(start.getTime() + MILLISECONDS_PER_DAY) };
}

/**
 * The locale whose weekday names the product writes.
 *
 * British English rather than the ISO-shaped one above, because this one is
 * read as a word by a gardener and not parsed. The two are the same seven
 * strings today; naming them apart is what stops a change to the date format
 * silently renaming Tuesday.
 */
const WEEKDAY_LOCALE = 'en-GB';

/**
 * Which day of the week an instant falls on, in a garden's own timezone.
 *
 * The notification voice names a day rather than a date: "The next thing is on
 * Tuesday" is read at a glance and "2027-04-20" is not.
 *
 * @param timeZone - The IANA timezone.
 * @param at - The instant.
 * @returns The weekday, in full.
 */
export function weekdayIn(timeZone: string, at: Date): string {
  return new Intl.DateTimeFormat(WEEKDAY_LOCALE, { timeZone, weekday: 'long' }).format(at);
}

/**
 * Which day of the week a plain calendar date falls on.
 *
 * A forecast day carries its date already expressed in the location's own
 * timezone, so there is no instant to convert and converting one would move the
 * day at either end of the world. It is read at noon UTC and formatted in UTC,
 * which is far enough from both midnights that no offset can shift it.
 *
 * @param isoDate - The date, as `YYYY-MM-DD`.
 * @returns The weekday, in full.
 */
export function weekdayOfDate(isoDate: string): string {
  return new Intl.DateTimeFormat(WEEKDAY_LOCALE, {
    timeZone: 'UTC',
    weekday: 'long',
  }).format(new Date(`${isoDate}T12:00:00Z`));
}
