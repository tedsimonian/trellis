import {
  addDays,
  clockHour,
  formatIsoDate,
  parseIsoDate,
  type CalendarDay,
  type ClockHour,
  MILLISECONDS_PER_MINUTE,
} from '@trellis/domain';

// `en-CA` is the locale whose short date format is exactly `YYYY-MM-DD`.
const ISO_DATE_LOCALE = 'en-CA';

export function calendarDayIn(timeZone: string, at: Date): CalendarDay {
  return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at) as CalendarDay;
}

export function localHourIn(timeZone: string, at: Date): ClockHour {
  const hour = new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  return clockHour(Number.parseInt(hour, 10));
}

// A zone's offset can change between the instant a pass runs and the start of that local day, so
// the first answer is refined once against the offset at the instant it found.
const OFFSET_PASSES = 2;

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

export interface DayBounds {
  readonly start: Date;
  readonly end: Date;
}

/**
 * Finds the instant a local day starts. A zone's offset can change between the instant a pass runs
 * and the start of that local day, so the first answer is refined against the offset at the
 * instant it found.
 */
function startOfLocalDay(timeZone: string, day: CalendarDay): Date {
  const midnightUtc = Date.parse(`${day}T00:00:00Z`);
  const midnightAtOffsetOf = (probe: Date): Date =>
    new Date(midnightUtc - offsetMinutesAt(timeZone, probe) * MILLISECONDS_PER_MINUTE);
  let start = new Date(midnightUtc);
  for (let pass = 0; pass < OFFSET_PASSES; pass += 1) {
    start = midnightAtOffsetOf(start);
  }
  return calendarDayIn(timeZone, start) === day ? start : midnightAtOffsetOf(start);
}

export function zonedDayBounds(timeZone: string, at: Date): DayBounds {
  const day = calendarDayIn(timeZone, at);
  return {
    start: startOfLocalDay(timeZone, day),
    end: startOfLocalDay(timeZone, formatIsoDate(addDays(parseIsoDate(day), 1))),
  };
}

const WEEKDAY_LOCALE = 'en-GB';

export function weekdayIn(timeZone: string, at: Date): string {
  return new Intl.DateTimeFormat(WEEKDAY_LOCALE, { timeZone, weekday: 'long' }).format(at);
}

// `sv-SE` is the locale whose short date and time format is exactly `YYYY-MM-DD HH:mm:ss`.
const TIMESTAMP_LOCALE = 'sv-SE';

/**
 * Writes an instant as the local time in a zone, in the form Ecowitt's history request takes.
 *
 * @returns the local time as `YYYY-MM-DD HH:mm:ss`
 */
export function localTimestampIn(timeZone: string, at: Date): string {
  return at.toLocaleString(TIMESTAMP_LOCALE, { timeZone });
}
