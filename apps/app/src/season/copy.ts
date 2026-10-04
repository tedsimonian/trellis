export const SEASON_TITLE = 'This season';

export const CLOSE_THE_SEASON = 'Close the season and go back to the day';

export const BACK_TO_THE_SEASON = 'Back to the season';

const META_SEPARATOR = ' · ';

const DAYS_PER_WEEK = 7;

export function taskCount(count: number): string {
  return `${String(count)} ${count === 1 ? 'task' : 'tasks'}`;
}

function tasksLeft(left: number): string {
  return left <= 0 ? 'nothing left' : `${taskCount(left)} left`;
}

const GROWING_SEASON_OVER = 'the growing season is over';

function moreGrowing(count: number, unit: 'day' | 'week'): string {
  return `${String(count)} more growing ${unit}${count === 1 ? '' : 's'}`;
}

export function growingLeft(days: number): string {
  if (days <= 0) return GROWING_SEASON_OVER;
  if (days < DAYS_PER_WEEK) return moreGrowing(days, 'day');
  return moreGrowing(Math.floor(days / DAYS_PER_WEEK), 'week');
}

export function seasonMeta(days: number, left: number): string {
  return [growingLeft(days), tasksLeft(left)].join(META_SEPARATOR);
}

export const WHEN_DONE = 'Done';

export const WHEN_LATE = 'Late';

export const WHEN_TODAY = 'Today';

export function whenByWeekday(weekday: string): string {
  return `By ${weekday}`;
}

export function whenInWeekOf(monday: string): string {
  return `Wk of ${monday}`;
}

export type MonthPart = 'Early' | 'Late';

export function whenInPartOfMonth(part: MonthPart, month: string): string {
  return `${part} ${month}`;
}

export function monthRange(first: string, last: string): string {
  return `${first} to ${last}`;
}

export function monthRangeInYear(first: string, last: string, year: string): string {
  return `${monthRange(first, last)} ${year}`;
}
