import { type CalendarDay, lastUsableDate, type Task, taskWindowState } from '@trellis/domain';
import { templateIdOf } from '@trellis/task-engine';

import {
  addCalendarDays,
  dayAndMonth,
  daysBetween,
  ordinalDay,
  weekdayAndDate,
  calendarWeekdayName,
  windowDateOf,
} from '../model/calendar';
import {
  GAVE_YOU_THIS,
  JUST_NOW,
  PICK_A_DAY,
  WINDOW_CLOSED,
  YESTERDAY,
  backstopSentence,
  weekdayAndOrdinal,
  whichDayQuestion,
} from './copy';

const COMPLETION_BACKSTOP_DAYS = 14;

export type CompletionDay =
  | { readonly kind: 'just-now' }
  | { readonly kind: 'yesterday' }
  | { readonly kind: 'picked'; readonly date: CalendarDay };

export interface CompletionDegree {
  readonly label: string;
  readonly answer: CompletionDay | null;
}

export const COMPLETION_DEGREES: readonly CompletionDegree[] = [
  { label: JUST_NOW, answer: { kind: 'just-now' } },
  { label: YESTERDAY, answer: { kind: 'yesterday' } },
  { label: PICK_A_DAY, answer: null },
];

export interface PickerRow {
  readonly date: CalendarDay;
  readonly label: string;
  readonly detail: string;
}

export interface CompletionPicker {
  readonly question: string;
  readonly rows: readonly PickerRow[];
  readonly boundary: string;
}

export function asksWhen(task: Task, answeringAt: Date): boolean {
  return taskWindowState(task, answeringAt) === 'overdue';
}

export function filedOn(answer: CompletionDay, today: CalendarDay): CalendarDay {
  if (answer.kind === 'picked') return answer.date;
  if (answer.kind === 'yesterday') return addCalendarDays(today, -1) ?? today;
  return today;
}

function earliestOffered(task: Task, today: CalendarDay): CalendarDay {
  const given = windowDateOf(task.window_start);
  const backstop = addCalendarDays(today, -COMPLETION_BACKSTOP_DAYS) ?? given;
  return given > backstop ? given : backstop;
}

interface PickerBounds {
  readonly yesterday: CalendarDay;
  readonly givenOn: CalendarDay | null;
}

function detailFor(date: CalendarDay, task: Task, bounds: PickerBounds): string {
  if (date === bounds.yesterday) return weekdayAndDate(date);
  if (date === lastUsableDate(task)) return `${dayAndMonth(date)}${WINDOW_CLOSED}`;
  if (date === bounds.givenOn) return `${dayAndMonth(date)}${GAVE_YOU_THIS}`;
  return dayAndMonth(date);
}

function pickerRows(task: Task, bounds: PickerBounds, span: number): readonly PickerRow[] {
  const { yesterday } = bounds;
  const rows: PickerRow[] = [];
  for (let back = 0; back <= span; back += 1) {
    const date = addCalendarDays(yesterday, -back);
    if (date === null) break;
    rows.push({
      date,
      label: date === yesterday ? YESTERDAY : calendarWeekdayName(date),
      detail: detailFor(date, task, bounds),
    });
  }
  return rows;
}

export function completionPicker(task: Task, today: CalendarDay): CompletionPicker {
  const yesterday = addCalendarDays(today, -1) ?? today;
  const earliest = earliestOffered(task, today);
  const boundedByTask = earliest === windowDateOf(task.window_start);
  const bounds: PickerBounds = { yesterday, givenOn: boundedByTask ? earliest : null };
  const span = daysBetween(earliest, yesterday) ?? 0;

  return {
    question: whichDayQuestion(templateIdOf(task)),
    rows: pickerRows(task, bounds, span),
    boundary: backstopSentence(
      weekdayAndOrdinal(calendarWeekdayName(earliest), ordinalDay(earliest)),
      boundedByTask,
    ),
  };
}
