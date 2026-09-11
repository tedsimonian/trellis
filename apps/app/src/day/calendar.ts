import {
  dayAndShortMonth,
  MONTH_SHORT_NAMES,
  shortYear,
  WEEKDAY_NAMES,
  yearOf,
} from '@trellis/domain';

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

/**
 * The same days spelled out, which is how a sentence names one.
 *
 * Read off `@trellis/domain` rather than written out again, because the engine
 * names a frost's own night from the same seven words and two copies of one
 * list eventually stop agreeing.
 */
const WEEKDAY_LONG = WEEKDAY_NAMES;

/**
 * The same months in their three-letter form, which is how a part of a month is
 * named.
 *
 * `Early Jun`, `Late Sep`. The season sheet says a month this way once a job is
 * far enough out that naming a week would be a false precision.
 *
 * Read off `@trellis/domain` rather than written out again, for the reason
 * `WEEKDAY_LONG` is: the engine writes a date into a task card's own words from
 * the same twelve words.
 */
const MONTH_SHORT = MONTH_SHORT_NAMES;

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

/** Days in one week, for naming the Monday a week is called after. */
const DAYS_PER_WEEK = 7;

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
 * The first instant of a day the phone itself just named.
 *
 * The other way round from `deviceDateOf`, and the pair is how a screen gets
 * from the clock to the instant every date rule takes: the season's days are
 * UTC-bounded, so a rule asked about "today" has to be asked about the start of
 * the gardener's own day rather than about the moment they opened the app.
 *
 * Not nullable, unlike `instantWithinDay`, because its callers hold a date that
 * came out of `deviceDateOf` moments earlier. A branch that cannot be taken on
 * every screen that narrows a crop list would be worse than the contract stated
 * here.
 *
 * @param date - A device date, in `YYYY-MM-DD` form.
 * @returns The instant that day starts at.
 */
export function dayStartOf(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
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
 * How long until the phone's own calendar turns over to the next day.
 *
 * Local rather than UTC, because the day the gardener is working through is the
 * day where they are standing, which is the day `deviceDateOf` states. The date
 * constructor is what carries a daylight-saving shift: asking for the start of
 * tomorrow in local terms gives the instant that day actually begins, whether
 * that is 23, 24 or 25 hours away.
 *
 * @param instant - The instant to count from, read at the edge of the app.
 * @returns Milliseconds from that instant to the next local midnight.
 */
export function millisecondsUntilNextDeviceDay(instant: Date): number {
  const nextDay = new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() + 1);
  return nextDay.getTime() - instant.getTime();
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
 * The first instant of the day the phone's own calendar is on.
 *
 * Local rather than UTC, and built through the date constructor rather than by
 * subtracting a time of day, because the constructor is the only thing that
 * carries a daylight-saving shift. It is the companion of
 * `millisecondsUntilNextDeviceDay`: one names where the gardener's day started
 * and the other how long is left of it.
 *
 * @param instant - The instant the phone read off its own clock.
 * @returns The instant the gardener's current day began.
 */
function deviceDayStartOf(instant: Date): Date {
  return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate());
}

/**
 * How much of the gardener's own day has gone, as a share of the whole of it.
 *
 * Measured against the length of that particular day rather than against a flat
 * twenty-four hours, because a spring-forward day is twenty-three hours long and
 * an autumn one twenty-five. Reading the wall clock's hours and minutes instead
 * puts the notch past the end of a short day and short of the end of a long one.
 *
 * @param instant - The instant the phone read off its own clock.
 * @returns The share, from 0 at local midnight to just under 1.
 */
function elapsedShareOfDeviceDay(instant: Date): number {
  const start = deviceDayStartOf(instant);
  const length = millisecondsUntilNextDeviceDay(start);
  if (length <= 0) return 0;
  return (instant.getTime() - start.getTime()) / length;
}

/**
 * The instant to evaluate a day at: the day being shown, at the point through it
 * the gardener has actually reached.
 *
 * The season's days are UTC-bounded and the gardener's clock is not, so one of
 * the two has to be translated, and this is where that is decided rather than
 * somewhere it could happen twice. Translating the clock is the right way round:
 * a window state is about how much of the day has gone, and the day a gardener
 * is working through is the day where they are standing. It also means the notch
 * on a window bar advances through their morning rather than jumping at a
 * boundary in another hemisphere.
 *
 * The translation is a share of a day rather than a time of day, which is what
 * keeps both ends of the arithmetic in one frame. Adding a wall-clock time of
 * day to a UTC midnight only lands in the right place while every window the
 * engine writes closes on a whole UTC day; the moment one closes part way
 * through a day, or the gardener's own day is not twenty-four hours long, the
 * two frames stop cancelling and the notch moves with the device's offset from
 * UTC rather than with the gardener. Measured as a share, the same local time of
 * day reads the same wherever the phone is standing.
 *
 * @param date - The day being shown, in `YYYY-MM-DD` form.
 * @param clock - The instant the phone read off its own clock.
 * @returns The instant inside that day, or null when the date is not a date.
 */
export function instantWithinDay(date: string, clock: Date): Date | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  const through = Math.round(elapsedShareOfDeviceDay(clock) * MILLISECONDS_PER_DAY);
  return new Date(start.getTime() + through);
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
 * The instant inside one calendar day the gardener has actually reached.
 *
 * `instantWithinDay` is the whole rule and this is the one fallback under it:
 * the clock itself, where the string is not a date and there is no day to place
 * it inside. There are two cases and not three, because `instantWithinDay` and
 * `dayBounds` both answer null on exactly the condition `utcMidnight` answers
 * null on, so a midnight fallback between them could never be reached.
 *
 * It sits here rather than beside either caller because three days read it: the
 * Tasks screen's shown day and the day being lived, and the Garden tab's own
 * shown day. Two spellings of one fallback would be two screens free to
 * disagree about what a shown day's instant is.
 *
 * @param date - The day, in `YYYY-MM-DD` form.
 * @param clock - The instant the phone read off its own clock.
 * @returns The instant inside that day, or the clock where the string names none.
 */
export function instantOn(date: string, clock: Date): Date {
  return instantWithinDay(date, clock) ?? clock;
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
 * The day of the month, as a number a threshold can be compared against.
 *
 * The season sheet halves a month at a day, so it needs the numeral rather than
 * the string the diary sets in its margin.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day, or null when the string is not a date.
 */
export function dayOfMonthNumber(date: string): number | null {
  return partsOf(date)?.day ?? null;
}

/**
 * The day of the month, which is the numeral the diary sets in its margin.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day as a number, or the string unchanged when it is not a date.
 */
export function dayOfMonth(date: string): string {
  const day = dayOfMonthNumber(date);
  return day === null ? date : String(day);
}

/**
 * The three-letter weekday, which sits under the numeral in the diary's margin.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The short weekday, or the string unchanged when it is not a date.
 */
export function shortWeekdayName(date: string): string {
  const instant = utcMidnight(date);
  return instant === null ? date : (WEEKDAY_SHORT[instant.getUTCDay()] ?? date);
}

/**
 * The month a date falls in, spelled out. The diary's chapter heading.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The month name, or the string unchanged when it is not a date.
 */
export function monthName(date: string): string {
  const parts = partsOf(date);
  return parts === null ? date : (MONTH_NAMES[parts.month - 1] ?? date);
}

/**
 * The month a date falls in, spelled out and carrying its own year.
 *
 * `August 2026`. The form a month takes on a surface that can span more than one
 * of them, which is the season sheet's heading: a plan keeps the days behind the
 * season the gardener is standing in, so a sheet opened a year on grouped its
 * rows `May`, `June`, `April`, `May` and the order was only explicable to a
 * reader who already knew which May was which.
 *
 * The join is here because this is where every month form the app draws already
 * lives, and the year it joins is `@trellis/domain`'s, for the reason
 * `dayAndShortMonth` is read from there: a year stated on two sides of the
 * product has to be one year.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The month and year, or the string unchanged when it is not a date.
 */
export function monthNameWithYear(date: string): string {
  const year = yearOf(date);
  return year === null ? date : `${monthName(date)} ${year}`;
}

/**
 * Whether a run of days falls in more than one calendar year.
 *
 * The one question both timelines ask before they name a month. The rule is the
 * one this module already keeps one level down in `nearDayName`, that a weekday
 * names a date only where the surface it sits on is bounded to a week: a bare
 * month names a month only where the surface cannot span a year.
 *
 * Asked of the whole run rather than of each label, so a surface is either all
 * years or none of them. A strip that annotated only the chips whose year
 * differed from today's would leave every other chip's year to be inferred,
 * which is the same riddle in a quieter form.
 *
 * Anything that is not a date is ignored rather than counted as a year of its
 * own, because every other function here hands a bad string back unchanged and a
 * surface must not start naming years because one date failed to parse.
 *
 * @param dates - The days being drawn, each in `YYYY-MM-DD` form.
 * @returns True where two of them fall in different years.
 */
export function crossesAYear(dates: readonly string[]): boolean {
  const years = new Set(dates.map(yearOf).filter((year): year is string => year !== null));
  return years.size > 1;
}

/**
 * The year a date falls in, and the same year elided to the two digits a narrow
 * surface has room for.
 *
 * `2026` and `'26`. Read off `@trellis/domain` rather than written again here,
 * and re-exported for the reason `dayAndShortMonth` is: a screen reads every
 * date form off this module, and the one definition lives beside the rest of
 * the product's date vocabulary.
 */
export { shortYear, yearOf };

/** Months in a year, for stepping off the end of one into the next. */
const MONTHS_PER_YEAR = 12;

/**
 * The month that follows the one a date falls in, spelled out.
 *
 * The counted line names a horizon rather than a date: everything it counts
 * falls before this month starts. December steps into January, which is right
 * for a season that crosses a new year and wrong for nothing.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The next month's name, or the string unchanged when it is not a date.
 */
export function monthAfter(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return MONTH_NAMES[parts.month % MONTHS_PER_YEAR] ?? date;
}

/**
 * The month a date belongs to, as a sortable key.
 *
 * The diary groups by this rather than by the month name, because a season that
 * crosses a new year holds two Januarys and they are not the same chapter.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The month in `YYYY-MM` form, or the string unchanged when it is not a date.
 */
export function monthKey(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return `${String(parts.year)}-${String(parts.month).padStart(ISO_FIELD_WIDTH, '0')}`;
}

/**
 * A date without its weekday: the day and the month.
 *
 * `10 April`, which is how a row of the completion picker names a day whose
 * weekday is already the row's own label.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day and month, or the string unchanged when it is not a date.
 */
export function dayAndMonth(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  return `${String(parts.day)} ${MONTH_NAMES[parts.month - 1] ?? ''}`;
}

/**
 * A date as the garden names one it is still weeks away from: the day and the
 * short month.
 *
 * `20 Apr`. This is the form the design system draws wherever a surface says
 * when something will next want attention rather than when a window closes:
 * `garden-scale.html` writes `Next 20 Apr` on a quiet row of the index and a
 * bare `20 Apr` on a quiet container inside a space.
 *
 * A weekday is deliberately not in it. `shortDate` names a weekday because the
 * window bar it belongs to is at most a fortnight long, so `Tue 20` cannot be
 * two different Tuesdays. A quiet row reaches as far ahead as the season does,
 * where a weekday says nothing and a repeated day of the month is ambiguous.
 *
 * The one definition lives in `@trellis/domain` and is re-exported here, so
 * that a screen reads it off this module beside every other calendar rule while
 * the engine fills a task card's own date slots from the very same function.
 * Two definitions of one form is how a card came to say `2027-04-19` on a
 * screen where every row around it said `19 Apr`.
 */
export { dayAndShortMonth };

/** The suffixes an English ordinal takes, indexed by the last digit. */
const ORDINAL_SUFFIXES = ['th', 'st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th', 'th'] as const;

/** The teens, which all take `th` however their last digit reads. */
const TEENS_FROM = 11;
const TEENS_TO = 13;

/**
 * The day of the month as a sentence names one.
 *
 * `the 6th`, which is how the completion picker states the day it cannot go
 * earlier than. A numeral alone reads as a count in the middle of a sentence.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The ordinal, or the string unchanged when it is not a date.
 */
export function ordinalDay(date: string): string {
  const parts = partsOf(date);
  if (parts === null) return date;
  const day = parts.day;
  const teen = day % 100 >= TEENS_FROM && day % 100 <= TEENS_TO;
  const suffix = teen ? 'th' : (ORDINAL_SUFFIXES[day % 10] ?? 'th');
  return `${String(day)}${suffix}`;
}

/**
 * The calendar date a whole number of days from another one.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @param days - How many days to move, which may be negative.
 * @returns The date moved, or null when the string is not a date.
 */
export function addDays(date: string, days: number): string | null {
  const start = utcMidnight(date);
  if (start === null) return null;
  return windowDateOf(new Date(start.getTime() + days * MILLISECONDS_PER_DAY));
}

/**
 * The month key a whole number of months from another one.
 *
 * The diary's strip reaches forward month by month, and a month is the one step
 * no count of days can take: a month is 28, 29, 30 or 31 days long, so stepping
 * by days lands in the wrong month four times a year. This steps the month
 * itself and answers the key rather than a date, because the day of the month
 * has no meaning once a month is what is being counted.
 *
 * @param key - A month in `YYYY-MM` form, as `monthKey` writes it.
 * @param months - How many months to move, which may be negative.
 * @returns The month moved, in `YYYY-MM` form, or the key unchanged when it is
 *   not a month.
 */
export function monthKeyAfter(key: string, months: number): string {
  const parts = partsOf(`${key}-01`);
  if (parts === null) return key;
  const moved = new Date(Date.UTC(parts.year, parts.month - 1 + months, 1));
  return monthKey(windowDateOf(moved));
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

/**
 * A day named the way a surface bounded to a week may name one, and by its date
 * once it is further off than that.
 *
 * The weekday alone is how a sentence names a day inside the same week, which is
 * what `Thursday` reads as. Past a week it stops being a name and becomes a
 * riddle: a forecast last checked ten months ago reads as "since Monday" beside
 * specimens written as "yesterday morning", and a gardener has no way to tell
 * that Monday from the one three days ago.
 *
 * So the rule this app already keeps for a date ahead is kept for one behind as
 * well: "a weekday names a date only where the surface it sits on is bounded to
 * a week", and anything reaching further takes the day and the short month.
 * Seven days is where it turns, because seven days ago is the same weekday as
 * today and there is no gap at which the two readings could both be right.
 *
 * @param date - The day being named, in `YYYY-MM-DD` form.
 * @param from - The day it is being named from, which is today.
 * @returns The weekday inside the week, and the day and short month outside it.
 */
export function nearDayName(date: string, from: string): string {
  const days = daysBetween(date, from);
  if (days === null) return date;
  return Math.abs(days) < DAYS_PER_WEEK ? weekdayName(date) : dayAndShortMonth(date);
}

/**
 * The month a date falls in, in its three-letter form.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The short month, or the string unchanged when it is not a date.
 */
export function shortMonthName(date: string): string {
  const parts = partsOf(date);
  return parts === null ? date : (MONTH_SHORT[parts.month - 1] ?? date);
}

/**
 * Whole months from one calendar date to another, ignoring the day.
 *
 * A season crossing a new year is counted right, because the year is part of
 * the arithmetic rather than being dropped the way a bare month number would
 * drop it.
 *
 * @param from - The earlier date, in `YYYY-MM-DD` form.
 * @param to - The later date, in the same form.
 * @returns The signed count of months, or null when either string is not a date.
 */
export function monthsApart(from: string, to: string): number | null {
  const start = partsOf(from);
  const end = partsOf(to);
  if (start === null || end === null) return null;
  return (end.year - start.year) * MONTHS_PER_YEAR + (end.month - start.month);
}

/**
 * The Monday of the week a date falls in.
 *
 * The season sheet names a week by that Monday's day of the month, `Wk of 20`,
 * so a week has to have one day that stands for it. Monday is that day because
 * the design system's own examples are all Mondays: `Wk of 20` and `Wk of 27`
 * against a Monday 13 April, and `Wk of 4`, `Wk of 11`, `Wk of 18` and `Wk of
 * 25` in the May that follows it.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns That Monday, in `YYYY-MM-DD` form, or the string unchanged when it is
 *   not a date.
 */
export function mondayOfWeek(date: string): string {
  const instant = utcMidnight(date);
  if (instant === null) return date;
  // `getUTCDay` counts from Sunday, and a week here starts on Monday, so the
  // Sunday at the end of a week is six days past its Monday rather than one
  // day before it.
  const sinceMonday = (instant.getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
  return addDays(date, -sinceMonday) ?? date;
}

/**
 * The date a day of the year falls on, in the same year as another date.
 *
 * The inverse of `dayOfYear`, and the reason the You screen can name a frost
 * date at all: the climate cell states its frost bands as days of the year,
 * because a percentile taken over thirty years belongs to no single one of them,
 * and a gardener reads a day and a month.
 *
 * Which year it is placed in is not a detail. A leap year puts an extra day in
 * front of every day after February, so the hundred and eleventh day of 2028 is
 * the day before the hundred and eleventh of 2026. The year is taken from a date
 * the caller already has rather than from the clock, for the reason every other
 * function in this module takes one: nothing here reads the time.
 *
 * @param reference - A date in `YYYY-MM-DD` form, whose year is used.
 * @param day - The day of the year, counting the first of January as one.
 * @returns The date in `YYYY-MM-DD` form, or null when the reference is not a date.
 */
export function dateOfDayOfYear(reference: string, day: number): string | null {
  const parts = partsOf(reference);
  if (parts === null) return null;
  // The day number is handed to `Date.UTC` as a day of January and normalised
  // from there, which is what carries February's own length without this
  // function holding a month table of its own.
  return windowDateOf(new Date(Date.UTC(parts.year, 0, day)));
}

/**
 * Which day of the year a date is, counting the first of January as one.
 *
 * The climate cell states its frost bands as days of the year rather than as
 * dates, because a percentile taken over thirty years belongs to no single one
 * of them. Reading a date the same way is what lets the two be compared.
 *
 * @param date - A date in `YYYY-MM-DD` form.
 * @returns The day of the year, or null when the string is not a date.
 */
export function dayOfYear(date: string): number | null {
  const parts = partsOf(date);
  const instant = utcMidnight(date);
  if (parts === null || instant === null) return null;
  const yearStart = Date.UTC(parts.year, 0, 1);
  return Math.round((instant.getTime() - yearStart) / MILLISECONDS_PER_DAY) + 1;
}
