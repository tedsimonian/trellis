import {
  clampToUnitInterval,
  lastUsableDate,
  type Task,
  taskWindowState,
  unitInterval,
  type UnitInterval,
  type WindowClosing,
} from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import { daysBetween, shortDate, windowDateOf } from '../model/calendar';
import { WINDOW_NAME_BY_FAMILY, daysLeftSentence, daysPastSentence } from './copy';
import { weatherTag } from './weather';

export type WindowFill = 'growth' | 'due' | 'cold';

export const CLOSING_FROM_SPENT_SHARE = 0.75;

const WHOLE_TRACK = unitInterval(1);

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface WindowBar {
  readonly startLabel: string;
  readonly endLabel: string;
  readonly spent: UnitInterval;
  readonly fill: WindowFill;
  readonly closingHatch: UnitInterval | null;
  readonly sentence: string;
  readonly name: string;
}

function closingHatchShare(task: Task): UnitInterval {
  const length = task.window_end.getTime() - task.window_start.getTime();
  if (length <= MILLISECONDS_PER_DAY) return WHOLE_TRACK;
  return clampToUnitInterval(MILLISECONDS_PER_DAY / length);
}

export function spentShare(task: Task, at: Date): UnitInterval {
  const length = task.window_end.getTime() - task.window_start.getTime();
  if (length <= 0) return WHOLE_TRACK;
  const elapsed = at.getTime() - task.window_start.getTime();
  return clampToUnitInterval(elapsed / length);
}

function windowFill(task: Task, spent: number): WindowFill {
  if (weatherTag(task) !== null) return 'cold';
  return spent >= CLOSING_FROM_SPENT_SHARE ? 'due' : 'growth';
}

export function daysLeft(task: WindowClosing, at: Date): number {
  return daysBetween(windowDateOf(at), lastUsableDate(task)) ?? 0;
}

export function windowBar(task: Task, at: Date): WindowBar | null {
  if (taskWindowState(task, at) === 'overdue') return null;
  const spent = spentShare(task, at);
  return {
    startLabel: shortDate(windowDateOf(task.window_start)),
    endLabel: shortDate(lastUsableDate(task)),
    spent,
    fill: windowFill(task, spent),
    closingHatch: weatherTag(task) === null ? null : closingHatchShare(task),
    sentence: daysLeftSentence(daysLeft(task, at)),
    name: WINDOW_NAME_BY_FAMILY[familyOf(task.template_id)],
  };
}

export function overdueSentence(task: Task, at: Date): string {
  return daysPastSentence(-daysLeft(task, at));
}

export function overdueLine(task: Task, at: Date): string | null {
  return taskWindowState(task, at) === 'overdue' ? overdueSentence(task, at) : null;
}
