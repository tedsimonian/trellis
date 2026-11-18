import type { CalendarDay, ExclusiveEnd } from './brands.js';
import { formatIsoDate, MILLISECONDS_PER_HOUR } from './clock.js';
import { APPROACHING_WINDOW_HOURS } from './constants.js';
import type {
  TaskCandidateStatus,
  TaskFamily,
  TaskStatus,
  TaskWindowState,
  Urgency,
} from './generated/enums.js';

export interface Justification {
  readonly crop_fields: readonly string[];
  readonly crop_version: number;
  readonly weather_rows: readonly string[];
  readonly observations: readonly string[];
  readonly precondition: string;
}

export type SlotValue = string | number | boolean;

export const HEADLINE_MAX_CHARS = 48;

export const CARD_BODY_MAX_CHARS = 140;

export const WEATHER_CLAUSE_MAX_CHARS = 140;

export const NAME_MAX_CHARS = 28;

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
  readonly window_end: ExclusiveEnd;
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
  readonly headline: string;
  readonly card_body: string;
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
    readonly window_end: ExclusiveEnd;
    readonly status: TaskStatus;
    readonly created_at: Date;
  };

export interface WindowClosing {
  readonly window_end: ExclusiveEnd;
}

export interface WindowBearing extends WindowClosing {
  readonly status: TaskStatus;
  readonly window_start: Date;
}

const LAST_INSTANT_STEP_MS = 1;

/**
 * Reads the last day a gardener may act on a window. This is the day to show on a card: the window's
 * end is exclusive, so its own day is the morning after.
 */
export function lastUsableDate(window: WindowClosing): CalendarDay {
  return formatIsoDate(new Date(window.window_end.getTime() - LAST_INSTANT_STEP_MS));
}

/**
 * Reads the day a window's exclusive end falls on, the day after its last usable day for a window
 * that ends at midnight. Never show it as the day to act by: that is {@link lastUsableDate}.
 */
export function closingDate(window: WindowClosing): CalendarDay {
  return formatIsoDate(new Date(window.window_end.getTime()));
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
