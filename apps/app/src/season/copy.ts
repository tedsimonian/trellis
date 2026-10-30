import type { CalendarDay } from '@trellis/domain';

export const SEASON_TITLE = 'This season';

export const CLOSE_THE_SEASON = 'Close';

export const BACK_TO_THE_SEASON = 'Back to the season';

const META_SEPARATOR = ' · ';

const DAYS_PER_WEEK = 7;

export function taskCount(count: number): string {
  return `${String(count)} ${count === 1 ? 'task' : 'tasks'}`;
}

function tasksLeft(left: number): string {
  return left <= 0 ? 'nothing left this month' : `${taskCount(left)} this month`;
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

export function whenByDate(date: string): string {
  return `By ${date}`;
}

export const FOOD_COMING = 'Food coming';

const FIRST_PICK_NOW = 'Ready now';

export function firstPickOn(on: CalendarDay, today: CalendarDay, date: string): string {
  return on <= today ? FIRST_PICK_NOW : `From about ${date}`;
}

export function monthRange(first: string, last: string): string {
  return `${first} to ${last}`;
}

export function monthRangeInYear(first: string, last: string, year: string): string {
  return `${monthRange(first, last)} ${year}`;
}
