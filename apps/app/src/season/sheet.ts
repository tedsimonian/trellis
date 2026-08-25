import { tokens } from '@trellis/design-tokens';
import {
  lastUsableDate,
  taskWindowState,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';

import { statusRole, type StatusRole } from '../day/card';
import {
  crossesAYear,
  dayOfMonth,
  dayOfMonthNumber,
  daysBetween,
  mondayOfWeek,
  monthKey,
  monthName,
  monthNameWithYear,
  monthsApart,
  shortMonthName,
  shortWeekdayName,
  yearOf,
} from '../day/calendar';
import { jobKey } from '../day/day';
import { daysLeft } from '../day/window';
import { placeOf, seasonPosition, type Season } from '../day/season';
import { completions, type AnswerLog } from '../record/answers';
import {
  SEASON_TITLE,
  WHEN_DONE,
  WHEN_LATE,
  WHEN_ONGOING,
  WHEN_TODAY,
  monthRange,
  monthRangeInYear,
  seasonMeta,
  whenByWeekday,
  whenInPartOfMonth,
  whenInWeekOf,
  type MonthPart,
} from './copy';

/**
 * The whole season, as one scrollable surface: which jobs it holds, in which
 * months, and when each of them is wanted.
 *
 * It answers the one question the day screen deliberately refuses to answer.
 * The day is a short stack worked through one card at a time and it says
 * nothing about what comes after; this is the only place in the product that
 * shows a whole season at once, which is why it is a sheet over the day rather
 * than a screen beside it.
 *
 * Everything here is a pure function of a season, a day, an instant and what
 * the gardener has answered. The view below it decides nothing: it is handed
 * the groups, the headings, the counts, the labels and the dimming already
 * worked out.
 *
 * **A row is one job, not one day of one.** A watering job re-issued every
 * morning is one thing the gardener has left to do, so the whole season is
 * folded onto `jobKey`, which is the same key the counted line under the day
 * counts by.
 */

/**
 * How far ahead a job still gets a weekday rather than a week, in days.
 *
 * The design system's own sheet is drawn on Monday 13 April. `Thin the
 * radishes` closes on Saturday the 18th, five days out, and reads `By Sat`;
 * `Harden off the tomatoes` closes seven days out and reads `Wk of 20`. So a
 * weekday covers anything inside a week, and a week takes over at seven, which
 * is also the point at which a bare weekday name stops being unambiguous.
 */
const WEEKDAY_WITHIN_DAYS = 7;

/**
 * How many months ahead a job still gets a week rather than a part of a month.
 *
 * The same sheet: every job in April, the month it is drawn in, and every job
 * in the May after it reads `Wk of` something, and from June onward the labels
 * become `Early Jun` and `Late Jul`. So the shown month and the one after it
 * are named by their weeks and everything past them by a part of a month.
 *
 * A calendar boundary rather than a count of days on purpose. The sheet already
 * draws a month change as a heading, so this is a change the gardener can see
 * coming; a threshold in days would flip a label from `Wk of 25` to `Late May`
 * on a morning with nothing on the surface to explain it.
 */
const WEEK_WITHIN_MONTHS = 1;

/**
 * The day of the month the late half of a month starts on.
 *
 * `Early` and `Late` are the only two parts the design system names, so a month
 * is halved rather than cut into thirds. No card states a date behind `Early
 * Jun` or `Late Jul`, so the split is the midpoint of an ordinary month rather
 * than a figure read off one of them.
 */
const LATE_FROM_DAY_OF_MONTH = 16;

/**
 * How many jobs a month has to hold to keep a heading of its own.
 *
 * The design system's sheet gives March three rows, April six, May five and
 * September three, and every one of those months keeps its own name. June, July
 * and August hold two, one and one, and the three are drawn as a single `June
 * to August` heading over four rows. So three is where a month stands alone.
 */
const MONTH_STANDS_ALONE_FROM = 3;

/**
 * How many spaces a garden has to hold before a row says which one it is in.
 *
 * `garden-scale.html`'s ladder gives a garden of one space no switcher at all,
 * because "the space. It is the garden". So at one space the place line would
 * put the garden's own name under every row of the whole season, which states
 * nothing and is the crowding that card's own rule against per-space badges is
 * written to prevent. From two upward it is the only thing on the row that tells
 * one bed's radish from another's.
 *
 * The diary does not take this condition, and the difference is the two cards.
 * `timeline-diary-entry.html` makes the place one of the four parts an entry is
 * built from and draws it on every specimen, repeats included; the sheet has no
 * card and takes the shape of the line from the diary rather than its
 * unconditional presence.
 */
const SPACES_WORTH_NAMING = 2;

/** One job of the season, as one row of the sheet. */
export interface SeasonSheetRow {
  /** What identifies the work itself, which is what makes a row stable across days. */
  readonly id: string;
  /** The job's own headline, as the engine wrote it. */
  readonly sentence: string;
  /**
   * Which space the job is in, or null where the row does not say.
   *
   * A line under the headline and never a way to file, which is the shape the
   * diary already draws and the captain's decision of 13 August 2026. Both
   * timelines resolve it through `placeOf`, because the design system's own
   * diary card states they are one lane drawn in two directions.
   *
   * The sheet needs it more than the day does. A task card carries the place in
   * its body, which the engine writes out of the container the planting sits in;
   * the sheet draws headlines alone, and a headline never carries a place,
   * because `renderRule.taskHeadlineMaxChars` is 48 and no headline carries a
   * slot the gardener typed. Two beds both growing radish therefore gave two
   * rows reading `Sow radish outdoors` with nothing to tell them apart.
   *
   * Null on every row of a garden of one space; see `SPACES_WORTH_NAMING`.
   */
  readonly place: string | null;
  /** When it is wanted, in the sheet's own closed vocabulary. */
  readonly when: string;
  /**
   * Which hue its mark carries, or null for a job already answered done.
   *
   * Null rather than a `done` hue, because a finished job is under no pressure
   * at all and the status ladder only ranks kinds of pressure. The mark is
   * still drawn; it simply has nothing to say.
   */
  readonly status: StatusRole | null;
  /** True for the one row the day being shown is about. */
  readonly today: boolean;
  /** True where the row is far enough behind to be drawn back. */
  readonly dim: boolean;
}

/** One heading and the rows under it. */
export interface SeasonSheetGroup {
  /** The month, or the stretch of months, this heading covers. */
  readonly heading: string;
  /** How many jobs fall under it, which the heading states on its right. */
  readonly count: number;
  /** True for the group holding the day being shown. */
  readonly now: boolean;
  readonly rows: readonly SeasonSheetRow[];
}

/** The whole sheet, ready to draw. */
export interface SeasonSheet {
  readonly title: string;
  /** The zone, the week of the season and how much of it is left. */
  readonly meta: string;
  readonly groups: readonly SeasonSheetGroup[];
}

/** Everything the sheet is derived from. */
export interface SeasonSheetInput {
  readonly season: Season;
  /** The day being shown, in `YYYY-MM-DD` form. It is the day the screen under the sheet is on. */
  readonly date: string;
  /** The instant inside that day every window state is derived at. */
  readonly at: Date;
  /** The gardener's two unit settings, which every sentence is written in. */
  readonly units: UnitPreferences;
  /** The whole answer log, which is what says a job is behind the gardener. */
  readonly log: AnswerLog;
}

/**
 * Every job the season holds, keyed by the work itself and in date order.
 *
 * The season's days are in order and each day's list is in generation order, so
 * the occurrences of one job come out in the order they were issued.
 */
function jobsOfSeason(
  season: Season,
  at: Date,
  units: UnitPreferences,
): ReadonlyMap<string, readonly Task[]> {
  const seen = new Set<string>();
  const byJob = new Map<string, Task[]>();
  for (const day of season.days) {
    for (const candidate of day.released) {
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      const task = synthesise(candidate, at, units);
      const key = jobKey(task);
      const already = byJob.get(key);
      if (already === undefined) byJob.set(key, [task]);
      else already.push(task);
    }
  }
  return byJob;
}

/** One job of the season, folded out of however many days issued it. */
interface Job {
  readonly key: string;
  /**
   * The occurrence the row speaks for.
   *
   * The earliest one the gardener can still act on: not answered done, and not
   * past its own window. A row is about what its job wants next, and a watering
   * job issued every morning has a fresh window every morning, so yesterday's
   * closed one says nothing about where the job stands today.
   *
   * It falls back to the most recent outstanding occurrence where every one of
   * them has closed, which is a job genuinely behind the gardener, and to the
   * last of all where they have all been answered.
   */
  readonly governing: Task;
  /** The last day that occurrence can still be done on. */
  readonly due: string;
  /** True once every occurrence has been answered done. */
  readonly done: boolean;
  /** True where the season issues this job on more than one day. */
  readonly repeating: boolean;
}

/** One job, or null for a key with nothing behind it, which cannot happen. */
function jobFrom(
  key: string,
  occurrences: readonly Task[],
  done: ReadonlySet<string>,
  at: Date,
): Job | null {
  const outstanding = occurrences.filter((task) => !done.has(task.id));
  const actionable = outstanding.filter((task) => taskWindowState(task, at) !== 'overdue');
  const governing = actionable[0] ?? outstanding.at(-1) ?? occurrences.at(-1);
  if (governing === undefined) return null;
  return {
    key,
    governing,
    due: lastUsableDate(governing),
    done: outstanding.length === 0,
    repeating: occurrences.length > 1,
  };
}

/**
 * The order the sheet reads in: by when each job is wanted.
 *
 * Chronological rather than by pressure, because the sheet answers what is
 * coming and when. Two jobs wanted on the same day are separated by the higher
 * urgency, and the key breaks the last tie so that the order never depends on
 * the order the season happened to be walked in.
 */
function compareJobs(left: Job, right: Job): number {
  if (left.due !== right.due) return left.due < right.due ? -1 : 1;
  const byUrgency = right.governing.urgency - left.governing.urgency;
  return byUrgency === 0 ? left.key.localeCompare(right.key) : byUrgency;
}

/** Which half of its month a date falls in. */
function partOfMonth(date: string): MonthPart {
  return (dayOfMonthNumber(date) ?? 1) >= LATE_FROM_DAY_OF_MONTH ? 'Late' : 'Early';
}

/** What a job past the coming week is called: a week, or a part of a month. */
function distantLabel(due: string, date: string): string {
  const months = monthsApart(date, due) ?? 0;
  if (months <= WEEK_WITHIN_MONTHS) return whenInWeekOf(dayOfMonth(mondayOfWeek(due)));
  return whenInPartOfMonth(partOfMonth(due), shortMonthName(due));
}

/**
 * When a job is wanted, in the sheet's own vocabulary.
 *
 * The ladder runs from the most definite answer to the least: a day, then a job
 * the season keeps asking for and so has no single date at all, then a job
 * behind the gardener, then a week, then a part of a month. Each step down is a
 * step the product takes only because the one above it would be a precision the
 * data does not have.
 *
 * **`Today` wins on the last day, and `Ongoing` takes every other day of a
 * run.** The captain settled it on 21 August 2026. `Ongoing` says the job
 * continues, which is the one thing that stops being true at midnight, so on
 * the day it matters most it is both the less accurate word and the less useful
 * one; and it is also the day the screen under this sheet says `Today is the
 * last day` about the same job. A repeating job whose last day has already gone
 * keeps `Ongoing`, because the season really does keep asking for it.
 *
 * How far ahead the job is comes from `daysLeft`, which is the same function
 * the day's own window bar and status kicker count with, against the same
 * `lastUsableDate` on the same occurrence. Counting it again here is what let
 * the two screens name two different days for one job.
 */
function whenLabel(job: Job, date: string, at: Date): string {
  if (job.done) return WHEN_DONE;
  const ahead = daysLeft(job.governing, at);
  if (ahead === 0) return WHEN_TODAY;
  if (job.repeating) return WHEN_ONGOING;
  if (ahead < 0) return WHEN_LATE;
  if (ahead < WEEKDAY_WITHIN_DAYS) return whenByWeekday(shortWeekdayName(job.due));
  return distantLabel(job.due, date);
}

/**
 * Whether a row is drawn back rather than lit.
 *
 * Only a finished job ever dims, and not straight away. The render rule
 * `seasonSheetUndimmedPastDays` is how long a finished job stays lit behind the
 * gardener, which is a week, so opening the sheet still shows what has just been
 * got through in full ink. Anything still wanted stays lit however far behind it
 * is, which is what keeps a late job from fading into the past instead of asking.
 */
function dimmed(job: Job, date: string): boolean {
  if (!job.done) return false;
  return (daysBetween(job.due, date) ?? 0) > tokens.renderRule.seasonSheetUndimmedPastDays;
}

/**
 * One job, as the row that stands for it.
 *
 * The place is handed in rather than resolved here, because resolving it needs
 * the whole season and everything else on the row is a fact about the job alone.
 */
function rowOf(job: Job, date: string, at: Date, place: string | null): SeasonSheetRow {
  const when = whenLabel(job, date, at);
  return {
    id: job.key,
    sentence: job.governing.headline,
    place,
    when,
    status: job.done ? null : statusRole(job.governing, at),
    // Read off the label rather than worked out again, so the row the day
    // belongs to and the word `Today` can never end up on two different rows.
    today: when === WHEN_TODAY,
    dim: dimmed(job, date),
  };
}

/** A row with the month it files under still attached. */
interface DatedRow {
  readonly due: string;
  readonly row: SeasonSheetRow;
}

/** One month of the sheet, before any of them are collapsed together. */
interface MonthOfRows {
  /** The month on its own, which is what a range names each end with. */
  readonly month: string;
  /**
   * The month as a heading of its own states it, carrying a year where the sheet
   * needs one.
   */
  readonly heading: string;
  /** Its year, or null where the sheet does not span more than one. */
  readonly year: string | null;
  readonly now: boolean;
  readonly rows: SeasonSheetRow[];
}

/**
 * One month of the sheet, named as the sheet's own span requires.
 *
 * @param due - The first due date the month holds, in `YYYY-MM-DD` form.
 * @param now - True for the month the day being shown falls in.
 * @param named - True where the sheet spans more than one calendar year.
 * @returns The month, with no rows in it yet.
 */
function monthOfRows(due: string, now: boolean, named: boolean): MonthOfRows {
  return {
    month: monthName(due),
    heading: named ? monthNameWithYear(due) : monthName(due),
    year: named ? yearOf(due) : null,
    now,
    rows: [],
  };
}

/**
 * The rows split by the month each falls in, in order.
 *
 * **A month names its own year wherever this sheet spans more than one.** A plan
 * keeps the days behind the season the gardener is standing in, so a sheet
 * opened a year on holds last spring's answered jobs beside this spring's, and
 * it grouped them `May`, `June`, `April`, `May` with nothing to say why April
 * came after June. The day being shown is part of the span as well as the rows,
 * because the year a reader measures every heading against is the year they are
 * standing in: a sheet of nothing but last autumn's work, read in April, is as
 * misreadable as one holding both.
 */
function monthsOf(dated: readonly DatedRow[], date: string): readonly MonthOfRows[] {
  const shown = monthKey(date);
  const named = crossesAYear([...dated.map((item) => item.due), date]);
  const months: MonthOfRows[] = [];
  let key: string | null = null;
  for (const item of dated) {
    const itemKey = monthKey(item.due);
    if (itemKey !== key) {
      key = itemKey;
      months.push(monthOfRows(item.due, itemKey === shown, named));
    }
    months.at(-1)?.rows.push(item.row);
  }
  return months;
}

/** A run of months with at least one in it, which is what a heading covers. */
type MonthRun = readonly [MonthOfRows, ...MonthOfRows[]];

/**
 * The year both ends of a run share, or null where they are in different ones.
 *
 * Null covers both of the cases a range writes its ends out in full for: a sheet
 * that names no years at all, where each end is already the bare month, and a
 * run that really does cross a year, where one year could not speak for both.
 */
function sharedYear(first: MonthOfRows, last: MonthOfRows): string | null {
  return first.year === last.year ? first.year : null;
}

/**
 * The heading over a run of two or more months.
 *
 * A run inside one year says that year once, `June to August 2026`, because the
 * design system's own heading is `June to August` and one year appended is the
 * smallest edit to it. A run that crosses one has to write both ends out,
 * `December 2026 to January 2027`, which is the one shape where the year is not
 * decoration.
 */
function rangeHeading(first: MonthOfRows, last: MonthOfRows): string {
  const shared = sharedYear(first, last);
  return shared === null
    ? monthRange(first.heading, last.heading)
    : monthRangeInYear(first.month, last.month, shared);
}

/** One heading over a run of months, which is one month wherever the run is one long. */
function groupOf(run: MonthRun): SeasonSheetGroup {
  const [first] = run;
  const last = run.at(-1) ?? first;
  const rows = run.flatMap((month) => month.rows);
  return {
    heading: last === first ? first.heading : rangeHeading(first, last),
    count: rows.length,
    now: run.some((month) => month.now),
    rows,
  };
}

/**
 * The months, with the thin ones read as one stretch.
 *
 * A month holding one or two jobs is not worth a heading of its own: three
 * headings over four rows is a table of contents rather than a season. So a run
 * of consecutive thin months is drawn as `June to August`, and a month holding
 * enough to stand on always keeps its own name. A single thin month between two
 * full ones is a run of one and keeps its name too.
 */
function collapseThinMonths(months: readonly MonthOfRows[]): readonly SeasonSheetGroup[] {
  const groups: SeasonSheetGroup[] = [];
  let run: MonthOfRows[] = [];
  const flush = (): void => {
    const [first, ...rest] = run;
    if (first !== undefined) groups.push(groupOf([first, ...rest]));
    run = [];
  };
  for (const month of months) {
    if (month.rows.length < MONTH_STANDS_ALONE_FROM) {
      run.push(month);
      continue;
    }
    flush();
    groups.push(groupOf([month]));
  }
  flush();
  return groups;
}

/**
 * Builds the whole sheet.
 *
 * @param input - The season, the day being shown, the settings and the whole answer log.
 * @returns The sheet, grouped, labelled and ordered.
 */
export function seasonSheet(input: SeasonSheetInput): SeasonSheet {
  const done = new Set(completions(input.log).map((completion) => completion.taskId));
  const jobs = [...jobsOfSeason(input.season, input.at, input.units)]
    .map(([key, occurrences]) => jobFrom(key, occurrences, done, input.at))
    .filter((job): job is Job => job !== null)
    .sort(compareJobs);
  const naming = input.season.spaces.length >= SPACES_WORTH_NAMING;
  const dated = jobs.map((job) => ({
    due: job.due,
    row: rowOf(job, input.date, input.at, naming ? placeOf(input.season, job.governing) : null),
  }));
  const { week, weeks } = seasonPosition(input.season, input.date);
  const left = jobs.filter((job) => !job.done).length;
  return {
    title: SEASON_TITLE,
    meta: seasonMeta(input.season.climate.hardiness_zone, week, weeks, left),
    groups: collapseThinMonths(monthsOf(dated, input.date)),
  };
}
