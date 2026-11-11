import {
  type CalendarDay,
  clampToUnitInterval,
  lastUsableDate,
  type Task,
  taskWindowState,
  unitInterval,
  type UnitInterval,
  type WindowClosing,
  MILLISECONDS_PER_DAY,
} from '@trellis/domain';
import { familyOf, templateIdOf } from '@trellis/task-engine';
import {
  calendarDayAndShortMonth,
  daysBetween,
  longDate,
  calendarWeekdayName,
  windowDateOf,
} from '../model/calendar';
import {
  daysPastSentence,
  deadlineKicker,
  type HeatStart,
  isNoRushFamily,
  WINDOW_OPENS_TODAY,
  windowFromLabel,
  windowLastDayLabel,
} from './copy';
import { weatherTag } from './weather';

export type WindowFill = 'growth' | 'due' | 'cold';

export const CLOSING_FROM_SPENT_SHARE = 0.75;

const WHOLE_TRACK = unitInterval(1);

export interface WindowBarModel {
  readonly spent: UnitInterval;
  readonly fill: WindowFill;
  readonly closingHatch: UnitInterval | null;
  readonly start: string;
  readonly end: string;
}

function windowLength(task: Task): number {
  return task.window_end.getTime() - task.window_start.getTime();
}

function closingHatchShare(task: Task): UnitInterval {
  return clampToUnitInterval(MILLISECONDS_PER_DAY / windowLength(task));
}

export function spentShare(task: Task, at: Date): UnitInterval {
  const length = windowLength(task);
  if (length <= 0) return WHOLE_TRACK;
  const elapsed = at.getTime() - task.window_start.getTime();
  return clampToUnitInterval(elapsed / length);
}

function windowFill(task: Task, spent: number): WindowFill {
  if (weatherTag(task) !== null) return 'cold';
  if (isNoRushFamily(familyOf(templateIdOf(task)))) return 'growth';
  return spent >= CLOSING_FROM_SPENT_SHARE ? 'due' : 'growth';
}

export function daysLeft(task: WindowClosing, at: Date): number {
  return daysBetween(windowDateOf(at), lastUsableDate(task)) ?? 0;
}

export function isOnLastDay(task: WindowClosing, today: CalendarDay): boolean {
  return lastUsableDate(task) <= today;
}

const HEAT_STARTS_ON_SLOT = 'heat_starts_on';

function heatStartOf(task: Task, at: Date): HeatStart | null {
  const slot = task.slot_values[HEAT_STARTS_ON_SLOT];
  if (typeof slot !== 'string') return null;
  const startsOn = slot as CalendarDay;
  const today = windowDateOf(at);
  if (startsOn < today) return null;
  return { today: startsOn === today, weekday: calendarWeekdayName(startsOn) };
}

export function deadlinePhrase(task: Task, at: Date): string {
  const last = lastUsableDate(task);
  const tag = weatherTag(task);
  return deadlineKicker(
    { days: daysLeft(task, at), weekday: calendarWeekdayName(last), date: longDate(last) },
    tag === null ? null : tag.word,
    familyOf(templateIdOf(task)),
    heatStartOf(task, at),
  );
}

function windowStartLabel(task: Task, at: Date): string {
  const start = windowDateOf(task.window_start);
  if (start === windowDateOf(at)) return WINDOW_OPENS_TODAY;
  return windowFromLabel(calendarDayAndShortMonth(start));
}

function windowEndLabel(task: Task): string {
  return windowLastDayLabel(calendarDayAndShortMonth(lastUsableDate(task)));
}

export function windowBar(task: Task, at: Date): WindowBarModel | null {
  if (taskWindowState(task, at) === 'overdue') return null;
  if (windowLength(task) <= MILLISECONDS_PER_DAY) return null;
  const spent = spentShare(task, at);
  return {
    spent,
    fill: windowFill(task, spent),
    closingHatch: weatherTag(task) === null ? null : closingHatchShare(task),
    start: windowStartLabel(task, at),
    end: windowEndLabel(task),
  };
}

export function overdueSentence(task: Task, at: Date): string {
  return daysPastSentence(-daysLeft(task, at));
}

export function overdueLine(task: Task, at: Date): string | null {
  return taskWindowState(task, at) === 'overdue' ? overdueSentence(task, at) : null;
}
