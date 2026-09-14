import { lastUsableDate, taskWindowState, type Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import {
  addDays,
  dayAndMonth,
  daysBetween,
  ordinalDay,
  weekdayName,
  windowDateOf,
} from './calendar';
import {
  GAVE_YOU_THIS,
  JUST_NOW,
  PICK_A_DAY,
  WINDOW_CLOSED,
  YESTERDAY,
  backstopSentence,
  whichDayQuestion,
} from './copy';

/**
 * Marking a job done after its window has closed.
 *
 * Three days late is normal gardening, not a failure, so the whole of this
 * module is about collecting a real date without implying one. Two rules from
 * the design system's late-completion scenario decide its shape.
 *
 * **The question is only asked when the window has closed.** A job finished
 * inside its window is filed on the day it was answered and nothing is asked,
 * because asking would make being on time cost more than being late. Closed is
 * measured against the day the gardener is standing in, so a job that closed
 * while they were away is asked about however long ago that was.
 *
 * **Every day an answer can be filed on is a day the gardener was offered.**
 * That is the whole contract of this module: the three degrees name today and
 * yesterday outright, and the list under them is bounded and states its own
 * bound. Nothing here may write a date the gardener was not shown.
 *
 * **The list is bounded at both ends, and it says so.** It goes back no further
 * than the day the task was given, because a completion before the task existed
 * is not a memory lapse but a corrupt record, and no further than the design
 * system's own backstop. The last row states whichever bound it hit rather than
 * hiding it.
 *
 * Nothing here reads a clock. The day is handed in, as it is everywhere else in
 * this app and in the engine.
 */

/**
 * How far back the list of days may reach, from the day the gardener is in.
 *
 * A fortnight. Past it the answer stops being a memory and starts being a guess,
 * and the last row says the bound it hit rather than hiding it.
 */
const COMPLETION_BACKSTOP_DAYS = 14;

/** How the gardener answered the question of when. */
export type CompletionDay =
  /** Today. The common case, and the one that costs a single tap. */
  | { readonly kind: 'just-now' }
  /** Yesterday, which is the second most common answer by a long way. */
  | { readonly kind: 'yesterday' }
  /** A day off the list. */
  | { readonly kind: 'picked'; readonly date: string };

/** One of the answers the question of when offers. */
export interface CompletionDegree {
  /** The words on it, which are the answer rather than a label for one. */
  readonly label: string;
  /** What it files, or null where it opens the list instead of answering. */
  readonly answer: CompletionDay | null;
}

/**
 * The degrees the question of when is answered in, in the order of the thing
 * being measured, which here is how long ago.
 *
 * The design system's confirmation rule is degrees rather than a boolean, and
 * `renderRule.confirmationMaxDegrees` is the ceiling on how many. That token
 * exists, in the system's own words, "so that a test can assert them, rather
 * than prose that a later screen quietly ignores", so this list is what the
 * footer draws from and `completion.test.ts` is what holds it to the ceiling.
 * The first degree is the primary because one tap covers the common case; the
 * rest are equal to each other and sit below it side by side.
 */
export const COMPLETION_DEGREES: readonly CompletionDegree[] = [
  { label: JUST_NOW, answer: { kind: 'just-now' } },
  { label: YESTERDAY, answer: { kind: 'yesterday' } },
  { label: PICK_A_DAY, answer: null },
];

/** One row of the picker. */
export interface PickerRow {
  /** The day it files against, in `YYYY-MM-DD` form. */
  readonly date: string;
  /** The row's own word: the weekday, or `Yesterday` for the first one. */
  readonly label: string;
  /** The date under it, carrying whichever boundary this row happens to be. */
  readonly detail: string;
}

/** The bounded list, the question above it, and the sentence that explains where it stops. */
export interface CompletionPicker {
  /**
   * The heading, naming the job by its own verb.
   *
   * It is written here rather than in the sheet because the sheet is handed one
   * object and draws it: the question, the boundary and the rows are three
   * statements about the same job and they must never come from two places.
   */
  readonly question: string;
  /** Most recent first, at most `renderRule.completionBackstopDays` long. */
  readonly rows: readonly PickerRow[];
  /** What the list says about its own earliest day. */
  readonly boundary: string;
}

/**
 * Whether the gardener has to be asked when they did it.
 *
 * The instant is the one the gardener is answering at and never the one the day
 * on the screen is drawn at. The two part only where the plan has run out and
 * the Tasks screen shows the last day it knows about, and that is exactly the
 * morning this question has to be asked: every window on that screen looks open
 * because it is being read months in the past.
 *
 * @param task - The job being answered.
 * @param answeringAt - The instant the gardener is answering at.
 * @returns True once the window has closed, and false at every other time.
 */
export function asksWhen(task: Task, answeringAt: Date): boolean {
  return taskWindowState(task, answeringAt) === 'overdue';
}

/** The day a job the gardener answered inside its window is filed on. */
export function filedOn(answer: CompletionDay, today: string): string {
  if (answer.kind === 'picked') return answer.date;
  if (answer.kind === 'yesterday') return addDays(today, -1) ?? today;
  return today;
}

/** The earliest day the list may reach: the task's own start, or the backstop. */
function earliestOffered(task: Task, today: string): string {
  const given = windowDateOf(task.window_start);
  const backstop = addDays(today, -COMPLETION_BACKSTOP_DAYS) ?? given;
  return given > backstop ? given : backstop;
}

/** The two ends of the list, as a row reads them. */
interface PickerBounds {
  /** The most recent day offered, which is the row that says `Yesterday`. */
  readonly yesterday: string;
  /**
   * The day the task was given, where that is what stops the list, and null
   * where the design system's backstop stopped it first.
   *
   * Null rather than the earliest day, because `GAVE_YOU_THIS` is a claim about
   * why the list ends where it does rather than a label for its last row: a
   * backstopped list ends on a day the task already existed on, so a row there
   * saying "the day I gave you this" states something untrue. It is the same
   * fact `backstopSentence` is handed, read once in `completionPicker`, so the
   * row and the sentence under the heading cannot disagree about it.
   */
  readonly givenOn: string | null;
}

/**
 * What a row says about itself beyond its date.
 *
 * @param date - The day the row files against, in `YYYY-MM-DD` form.
 * @param task - The job being answered.
 * @param bounds - Where the list stops, and why it stops there.
 * @returns The line under the row's own word.
 */
function detailFor(date: string, task: Task, bounds: PickerBounds): string {
  if (date === bounds.yesterday) return `${weekdayName(date)} ${dayAndMonth(date)}`;
  if (date === lastUsableDate(task)) return `${dayAndMonth(date)}${WINDOW_CLOSED}`;
  if (date === bounds.givenOn) return `${dayAndMonth(date)}${GAVE_YOU_THIS}`;
  return dayAndMonth(date);
}

/**
 * The days a late completion may be filed on, most recent first.
 *
 * A list rather than a calendar, and that is a design decision rather than an
 * implementation one: a wheel or a month grid is a precision instrument for a
 * question that only needs which day this week, and neither is usable with wet
 * hands. Today is absent because it is the primary answer above the list.
 *
 * @param task - The job being answered.
 * @param today - The day the gardener is answering on, in `YYYY-MM-DD` form.
 * @returns The rows and the sentence that bounds them.
 */
export function completionPicker(task: Task, today: string): CompletionPicker {
  const yesterday = addDays(today, -1) ?? today;
  const earliest = earliestOffered(task, today);
  const boundedByTask = earliest === windowDateOf(task.window_start);
  const bounds: PickerBounds = { yesterday, givenOn: boundedByTask ? earliest : null };
  const span = daysBetween(earliest, yesterday) ?? 0;
  const rows: PickerRow[] = [];

  for (let back = 0; back <= span; back += 1) {
    const date = addDays(yesterday, -back);
    if (date === null) break;
    rows.push({
      date,
      label: date === yesterday ? YESTERDAY : weekdayName(date),
      detail: detailFor(date, task, bounds),
    });
  }

  return {
    question: whichDayQuestion(familyOf(task.template_id)),
    rows,
    boundary: backstopSentence(
      `${weekdayName(earliest)} the ${ordinalDay(earliest)}`,
      boundedByTask,
    ),
  };
}
