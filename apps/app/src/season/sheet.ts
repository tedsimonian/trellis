import {
  lastUsableDate,
  taskWindowState,
  type CalendarDay,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
} from '@trellis/domain';

import { batchLine } from '../day/batch';
import { statusRole, type StatusRole } from '../day/card';
import { windowFromLabel } from '../day/copy';
import {
  crossesAYear,
  calendarDayAndShortMonth,
  daysBetween,
  monthKey,
  monthName,
  monthNameWithYear,
  shortWeekdayName,
  windowDateOf,
  yearOf,
} from '../model/calendar';
import { foodComing } from './food-coming';
import { jobKey } from '../model/job-key';
import { drawn } from '../model/drawn';
import { daysLeft } from '../day/window';
import { familyOf, TOO_LATE_TEMPLATE_ID } from '@trellis/task-engine';
import { placeOf, seasonPosition, type Season } from '../model/season';
import { completions, type AnswerLog } from '../model/answer-log';
import {
  SEASON_TITLE,
  WHEN_DONE,
  WHEN_LATE,
  WHEN_TODAY,
  firstPickOn,
  monthRange,
  monthRangeInYear,
  seasonMeta,
  taskCount,
  whenByDate,
} from './copy';

const MONTH_STANDS_ALONE_FROM = 3;

const SPACES_WORTH_NAMING = 2;

export interface SeasonSheetRow {
  readonly id: string;
  readonly task: Task;
  readonly sentence: string;
  readonly place: string | null;
  readonly batch: string | null;
  readonly when: string;
  readonly status: StatusRole | null;
  readonly today: boolean;
  readonly dim: boolean;
  readonly done: boolean;
}

export interface SeasonSheetGroup {
  readonly heading: string;
  readonly count: string;
  readonly now: boolean;
  readonly rows: readonly SeasonSheetRow[];
}

export interface SeasonSheetFood {
  readonly id: string;
  readonly crop: string;
  readonly when: string;
}

export interface SeasonSheet {
  readonly title: string;
  readonly meta: string;
  readonly food: readonly SeasonSheetFood[];
  readonly groups: readonly SeasonSheetGroup[];
}

export interface SeasonSheetInput {
  readonly season: Season;
  readonly date: CalendarDay;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly log: AnswerLog;
}

function isProjectedTooLate(candidate: TaskCandidate, releasedOn: CalendarDay, today: CalendarDay) {
  return candidate.template_id === TOO_LATE_TEMPLATE_ID && releasedOn > today;
}

function jobsOfSeason(
  season: Season,
  today: CalendarDay,
  at: Date,
  units: UnitPreferences,
): ReadonlyMap<string, readonly Task[]> {
  const seen = new Set<string>();
  const byJob = new Map<string, Task[]>();
  for (const day of season.days) {
    for (const candidate of day.released) {
      if (seen.has(candidate.id)) continue;
      if (isProjectedTooLate(candidate, day.date, today)) continue;
      seen.add(candidate.id);
      const task = drawn(candidate, at, units);
      const key = jobKey(task);
      const already = byJob.get(key);
      if (already === undefined) byJob.set(key, [task]);
      else already.push(task);
    }
  }
  return byJob;
}

function isOpenObservation(task: Task, at: Date): boolean {
  return familyOf(task.template_id) === 'observe.confirm' && daysLeft(task, at) >= 0;
}

function dueOf(task: Task, at: Date): CalendarDay {
  if (!isOpenObservation(task, at)) return lastUsableDate(task);
  const today = windowDateOf(at);
  const opens = windowDateOf(task.window_start);
  return opens > today ? opens : today;
}

interface Job {
  readonly key: string;
  readonly governing: Task;
  readonly due: CalendarDay;
  readonly done: boolean;
}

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
    due: dueOf(governing, at),
    done: outstanding.length === 0,
  };
}

function compareJobs(left: Job, right: Job): number {
  if (left.due !== right.due) return left.due < right.due ? -1 : 1;
  const byUrgency = right.governing.urgency - left.governing.urgency;
  return byUrgency === 0 ? left.key.localeCompare(right.key) : byUrgency;
}

function observationLabel(job: Job, at: Date): string {
  if (job.due <= windowDateOf(at)) return WHEN_TODAY;
  return windowFromLabel(calendarDayAndShortMonth(job.due));
}

function whenLabel(job: Job, at: Date): string {
  if (job.done) return WHEN_DONE;
  if (isOpenObservation(job.governing, at)) return observationLabel(job, at);
  const ahead = daysLeft(job.governing, at);
  if (ahead === 0) return WHEN_TODAY;
  if (ahead < 0) return WHEN_LATE;
  const opens = windowDateOf(job.governing.window_start);
  if (opens > windowDateOf(at)) return windowFromLabel(calendarDayAndShortMonth(opens));
  return whenByDate(`${shortWeekdayName(job.due)} ${calendarDayAndShortMonth(job.due)}`);
}

const UNDIMMED_PAST_DAYS = 7;

function dimmed(job: Job, date: CalendarDay): boolean {
  if (!job.done) return false;
  return (daysBetween(job.due, date) ?? 0) > UNDIMMED_PAST_DAYS;
}

interface RowPlacing {
  readonly place: string | null;
  readonly batch: string | null;
}

function rowOf(job: Job, date: CalendarDay, at: Date, placing: RowPlacing): SeasonSheetRow {
  const when = whenLabel(job, at);
  return {
    id: job.key,
    task: job.governing,
    sentence: job.governing.headline,
    ...placing,
    when,
    status: job.done ? null : statusRole(job.governing, at),
    today: when === WHEN_TODAY,
    dim: dimmed(job, date),
    done: job.done,
  };
}

interface DatedRow {
  readonly due: CalendarDay;
  readonly row: SeasonSheetRow;
}

interface MonthOfRows {
  readonly month: string;
  readonly heading: string;
  readonly year: string | null;
  readonly now: boolean;
  readonly rows: SeasonSheetRow[];
}

function monthOfRows(due: CalendarDay, now: boolean, named: boolean): MonthOfRows {
  return {
    month: monthName(due),
    heading: named ? monthNameWithYear(due) : monthName(due),
    year: named ? yearOf(due) : null,
    now,
    rows: [],
  };
}

function monthsOf(dated: readonly DatedRow[], date: CalendarDay): readonly MonthOfRows[] {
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

type MonthRun = readonly [MonthOfRows, ...MonthOfRows[]];

function sharedYear(first: MonthOfRows, last: MonthOfRows): string | null {
  return first.year === last.year ? first.year : null;
}

function rangeHeading(first: MonthOfRows, last: MonthOfRows): string {
  const shared = sharedYear(first, last);
  return shared === null
    ? monthRange(first.heading, last.heading)
    : monthRangeInYear(first.month, last.month, shared);
}

function groupOf(run: MonthRun): SeasonSheetGroup {
  const [first] = run;
  const last = run.at(-1) ?? first;
  const rows = run.flatMap((month) => month.rows);
  return {
    heading: last === first ? first.heading : rangeHeading(first, last),
    count: taskCount(rows.length),
    now: run.some((month) => month.now),
    rows,
  };
}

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

export function seasonSheet(input: SeasonSheetInput): SeasonSheet {
  const done = new Set(completions(input.log).map((completion) => completion.taskId));
  const jobs = [...jobsOfSeason(input.season, input.date, input.at, input.units)]
    .map(([key, occurrences]) => jobFrom(key, occurrences, done, input.at))
    .filter((job): job is Job => job !== null)
    .sort(compareJobs);
  const naming = input.season.spaces.length >= SPACES_WORTH_NAMING;
  const dated = jobs.map((job) => ({
    due: job.due,
    row: rowOf(job, input.date, input.at, {
      place: naming ? placeOf(input.season, job.governing) : null,
      batch: batchLine(job.governing, input.season),
    }),
  }));
  const { daysLeft } = seasonPosition(input.season, input.date);
  const thisMonth = monthKey(input.date);
  const left = jobs.filter((job) => !job.done && monthKey(job.due) === thisMonth).length;
  return {
    title: SEASON_TITLE,
    meta: seasonMeta(daysLeft, left),
    food: foodComing({
      season: input.season,
      log: input.log,
      today: input.date,
      at: input.at,
    }).map((item) => ({
      id: item.id,
      crop: item.crop,
      when: firstPickOn(item.on, input.date, calendarDayAndShortMonth(item.on)),
    })),
    groups: collapseThinMonths(monthsOf(dated, input.date)),
  };
}
