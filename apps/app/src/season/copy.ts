import { countWord } from '../day/copy';

export const SEASON_TITLE = 'Your first season';

export const SEASON_CONTROL_LABEL = 'The whole season';

export const CLOSE_THE_SEASON = 'Close the season and go back to the day';

const META_SEPARATOR = ' · ';

const DAYS_PER_WEEK = 7;

function thingsLeft(left: number): string {
  if (left <= 0) return 'nothing left';
  return `${countWord(left)} ${left === 1 ? 'thing' : 'things'} left`;
}

const GROWING_SEASON_OVER = 'the growing season is over';

export function growingLeft(days: number): string {
  if (days <= 0) return GROWING_SEASON_OVER;
  if (days < DAYS_PER_WEEK) return `${countWord(days)} more growing ${days === 1 ? 'day' : 'days'}`;
  const weeks = Math.floor(days / DAYS_PER_WEEK);
  return `${countWord(weeks)} more growing ${weeks === 1 ? 'week' : 'weeks'}`;
}

export function seasonMeta(days: number, left: number): string {
  return [growingLeft(days), thingsLeft(left)].join(META_SEPARATOR);
}

export const WHEN_DONE = 'Done';

export const WHEN_LATE = 'Late';

export const WHEN_TODAY = 'Today';

export const WHEN_ONGOING = 'Ongoing';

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
