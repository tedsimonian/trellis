import { z } from 'zod';

import type { CalendarDay } from './brands.js';
import { formatIsoDate } from './clock.js';
import { APPROACHING_WINDOW_HOURS } from './constants.js';
import type {
  TaskCandidateStatus,
  TaskFamily,
  TaskStatus,
  TaskWindowState,
  Urgency,
} from './generated/enums.js';

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

export interface Justification {
  readonly crop_fields: readonly string[];
  readonly crop_version: number;
  readonly weather_rows: readonly string[];
  readonly observations: readonly string[];
  readonly precondition: string;
}

export type SlotValue = string | number | boolean;

const TASK_HEADLINE_MAX_CHARS = 48;

const CARD_BODY_MAX_CHARS = 140;

export const taskHeadlineSchema = z
  .string()
  .min(1)
  .max(TASK_HEADLINE_MAX_CHARS)
  .brand<'TaskHeadline'>();

export type TaskHeadline = z.infer<typeof taskHeadlineSchema>;

function isTaskHeadline(value: string): value is TaskHeadline {
  return value.length > 0 && value.length <= TASK_HEADLINE_MAX_CHARS;
}

export function taskHeadline(value: string): TaskHeadline {
  if (!isTaskHeadline(value)) {
    throw new Error(
      `A task headline holds ${String(TASK_HEADLINE_MAX_CHARS)} characters at most, and this one is ${String(value.length)}: "${value}".`,
    );
  }
  return value;
}

export const cardBodySchema = z.string().min(1).max(CARD_BODY_MAX_CHARS).brand<'CardBody'>();

export type CardBody = z.infer<typeof cardBodySchema>;

function isCardBody(value: string): value is CardBody {
  return value.length > 0 && value.length <= CARD_BODY_MAX_CHARS;
}

export function cardBody(value: string): CardBody {
  if (!isCardBody(value)) {
    throw new Error(
      `A card body holds ${String(CARD_BODY_MAX_CHARS)} characters at most, and this one is ${String(value.length)}: "${value}".`,
    );
  }
  return value;
}

export const GARDENER_TYPED_SLOTS: ReadonlySet<string> = new Set(['container_label']);

export interface TaskCandidate {
  readonly id: string;
  readonly garden_space_id: string;
  readonly planting_id: string | null;
  readonly subject_task_id: string | null;
  readonly family: TaskFamily;
  readonly rule_id: string;
  readonly template_id: string;
  readonly slot_values: Readonly<Record<string, SlotValue>>;
  readonly urgency: Urgency;
  readonly weather_dependent: boolean;
  readonly window_start: Date;
  readonly window_end: Date;
  readonly window_clamped_to_band?: boolean;
  readonly justification: Justification;
}

export interface JudgedCandidate {
  readonly candidate: TaskCandidate;
  readonly status: TaskCandidateStatus;
  readonly reason: string | null;
}

export type DiaryLines =
  | { readonly diary_headline: string; readonly diary_note: string }
  | { readonly diary_headline: null; readonly diary_note: null };

export interface TaskSentences {
  readonly headline: TaskHeadline;
  readonly card_body: CardBody;
  readonly instructions: string;
  readonly success_criterion: string;
}

export type TaskCopy = TaskSentences & DiaryLines;

export function diaryLines(headline: string | null, note: string | null): DiaryLines {
  return headline === null || note === null
    ? { diary_headline: null, diary_note: null }
    : { diary_headline: headline, diary_note: note };
}

export interface TaskFigures {
  readonly template_id: string;
  readonly slot_values: Readonly<Record<string, SlotValue>>;
}

export type Task = TaskCopy &
  TaskFigures & {
    readonly id: string;
    readonly garden_space_id: string;
    readonly planting_id: string | null;
    readonly subject_task_id: string | null;
    readonly candidate_id: string;
    readonly crop_version: number | null;
    readonly urgency: Urgency;
    readonly weather_dependent: boolean;
    readonly window_start: Date;
    readonly window_end: Date;
    readonly status: TaskStatus;
    readonly created_at: Date;
  };

export interface WindowClosing {
  readonly window_end: Date;
}

export interface WindowBearing extends WindowClosing {
  readonly status: TaskStatus;
  readonly window_start: Date;
}

const LAST_INSTANT_STEP_MS = 1;

export function lastUsableDate(window: WindowClosing): CalendarDay {
  return formatIsoDate(new Date(window.window_end.getTime() - LAST_INSTANT_STEP_MS));
}

export function taskWindowState(task: WindowBearing, at: Date): TaskWindowState {
  if (task.status !== 'released') {
    return 'inactive';
  }
  if (at.getTime() > task.window_end.getTime()) {
    return 'overdue';
  }
  if (at.getTime() > task.window_end.getTime() - APPROACHING_WINDOW_HOURS * MILLISECONDS_PER_HOUR) {
    return 'approaching';
  }
  if (at.getTime() >= task.window_start.getTime()) {
    return 'open';
  }
  return 'scheduled';
}

const WINDOW_STATE_ORDER: readonly TaskWindowState[] = [
  'overdue',
  'approaching',
  'open',
  'scheduled',
  'inactive',
];

export function compareTasksForDisplay(left: Task, right: Task, at: Date): number {
  const leftState = WINDOW_STATE_ORDER.indexOf(taskWindowState(left, at));
  const rightState = WINDOW_STATE_ORDER.indexOf(taskWindowState(right, at));
  if (leftState !== rightState) {
    return leftState - rightState;
  }
  if (left.urgency !== right.urgency) {
    return right.urgency - left.urgency;
  }
  return left.window_end.getTime() - right.window_end.getTime();
}
