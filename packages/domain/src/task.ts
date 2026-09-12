import { formatIsoDate } from './clock.js';
import { APPROACHING_WINDOW_HOURS } from './constants.js';
import type {
  TaskCandidateStatus,
  TaskFamily,
  TaskStatus,
  TaskWindowState,
  Urgency,
} from './generated/enums.js';

/** Milliseconds in one hour. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * Why a candidate exists, in a form that can be re-run.
 *
 * This block is not decoration. It is what lets the validator check a
 * template's preconditions, what lets the diary explain a decision months
 * later, what makes a wrong task traceable to the crop field that caused it,
 * and what revalidation re-runs each day against a fresh forecast. A task that
 * does not carry the test that justified it cannot be revalidated, and
 * "cancel and reissue" then becomes something an engineer remembers to do
 * rather than a stage that runs.
 */
export interface Justification {
  /** Dotted paths into the crop record, such as `sowing.sow_depth_mm`. */
  readonly crop_fields: readonly string[];
  /** The published version of the crop record the values were read from. */
  readonly crop_version: number;
  /** Keys identifying the weather rows used, such as `cell:44.98,-93.26:2027-04-15`. */
  readonly weather_rows: readonly string[];
  /** Keys identifying observations used, in the same form. */
  readonly observations: readonly string[];
  /**
   * The precondition, in words, that must still hold for this task to be worth
   * doing. Revalidation re-tests it; the diary quotes it when it stops holding.
   */
  readonly precondition: string;
}

/** A slot value a template may substitute. Validated before it ever reaches a template. */
export type SlotValue = string | number | boolean;

/**
 * The slots whose value a person supplied rather than this product writing it.
 *
 * Every other slot is a figure off a curated crop record, a date, a count, or a
 * name off the catalogue: `plant_name` is `crop.common_name`, which only
 * `pnpm crops:publish` writes. `container_label` is the gardener's own, written
 * through `set_container_label`, and the generator copies it onto a candidate
 * for every sowing, watering, thinning and picking job it raises.
 *
 * It is stated here beside `SlotValue` because it is a fact about what a slot
 * carries rather than about any one reader of it, and both readers are outside
 * this package: `packages/agent` marks these values where it writes them into a
 * prompt, and the generator in `packages/task-engine` is what fills them.
 *
 * A list rather than a total record, because slot names are open: a template
 * declares its own and no closed vocabulary bounds them. What keeps the list
 * honest is a sweep rather than the compiler, in
 * `apps/engine/src/pipeline/gardener-text-is-marked.test.ts`, which runs the
 * real generator over a garden whose every gardener-owned field carries a
 * sentinel and refuses to find one outside a mark.
 */
export const GARDENER_TYPED_SLOTS: ReadonlySet<string> = new Set(['container_label']);

/**
 * What the deterministic generator produces.
 *
 * A candidate carries no language at all: a template identifier, slot values
 * and a justification. Language is added later, from a written template, and
 * a model writes none of it: the most it is allowed is to choose which of this
 * product's own connective sentences leads one job's card.
 */
export interface TaskCandidate {
  readonly id: string;
  readonly garden_space_id: string;
  readonly planting_id: string | null;
  /**
   * The task this one asks about, or null where it asks about a plant.
   *
   * Non-null on `observe.confirm` and nowhere else. A confirmation exists
   * because a job's window closed with nothing said, and answering it writes a
   * status on that job, so it has to name it.
   */
  readonly subject_task_id: string | null;
  readonly family: TaskFamily;
  readonly rule_id: string;
  readonly template_id: string;
  readonly slot_values: Readonly<Record<string, SlotValue>>;
  readonly urgency: Urgency;
  readonly weather_dependent: boolean;
  readonly window_start: Date;
  readonly window_end: Date;
  /**
   * True when this window was cut short by the calendar band the rule read it
   * from, rather than being the length its family would otherwise give it.
   *
   * A claim rather than a note: the validator waives the family's window floor
   * for a candidate that carries it, and enforces the floor for one that does
   * not. A sowing job offered two days before its sowing window shuts carries a
   * two-day window and says so here, and a frost card raised inside the last
   * `WINDOW_BOUNDS_BY_FAMILY['frost.protect'].minHours` of the day the frost
   * falls on carries whatever is left of that day; every other job omits the
   * field.
   *
   * See `MIN_BAND_CLAMPED_WINDOW_HOURS` for why the shorter job is offered at
   * all rather than withheld.
   */
  readonly window_clamped_to_band?: boolean;
  readonly justification: Justification;
}

/** A candidate after the pipeline has judged it. */
export interface JudgedCandidate {
  readonly candidate: TaskCandidate;
  readonly status: TaskCandidateStatus;
  /** Why it was refused, in plain words. Null when it was not refused. */
  readonly reason: string | null;
}

/**
 * The words one task is drawn in.
 *
 * Six copy fields, because the product draws the task in four places. The
 * headline and the card body are the task card, and the design system caps the
 * length of both. The instructions are the whole thing, which the card does not
 * try to hold: the design system puts them behind a disclosure or in the task
 * detail view, and they are not capped because the detail is what the gardener
 * is here for. A card that truncated the instructions to fit would be throwing
 * away the product's whole value, so the short line is written rather than cut.
 *
 * The next two are the diary, which is the third place and the only one written
 * in the past tense. A task the gardener said they did becomes one dated entry,
 * and the entry has to state what was done and the figure it was done to, so
 * that the record is worth reading back a season later.
 *
 * The sixth belongs to the detail view, which is the fourth place, and it is the
 * only one that describes the future: what the gardener should be able to see
 * once the job has worked.
 *
 * **It is a shape rather than a store**, which is the whole of amendment A6
 * said about a task. Every one of the six is written from a template and the
 * task's own `slot_values`, so any of them can be written again from the same
 * figures at the moment somebody is told it. `tasks` carries a copy of all six
 * because `promote_candidate` writes them, and that copy is a record of what a
 * card said rather than the source of what it says.
 */
export interface TaskCopy {
  /** The card's first line, under `renderRule.taskHeadlineMaxChars`. */
  readonly headline: string;
  /** The one line of instruction the card shows, under `renderRule.cardBodyMaxChars`. */
  readonly card_body: string;
  /** The whole instruction, uncapped, for the surface that has room for it. */
  readonly instructions: string;
  /**
   * The diary's own line, in the past tense, under
   * `renderRule.taskHeadlineMaxChars`, or null where the job files no entry.
   *
   * Null on `observe.confirm` and nowhere else. The diary records what happened
   * in the garden, and answering a question is not something that happened in
   * the garden: it is how the record of something else gets settled. The pair
   * is null together, and the database says so with a check constraint.
   */
  readonly diary_headline: string | null;
  /** The sentence under it, carrying the figure the work was done to. Null with the line above. */
  readonly diary_note: string | null;
  /**
   * What the gardener will see if this went right, uncapped.
   *
   * The sixth copy field and the fourth place the product draws a task, which
   * is the task detail view. It is the one part of a job no other surface
   * carries: a week after sowing it is what tells a slow seed from a dead one,
   * and no window bar, card body or diary line answers that.
   */
  readonly success_criterion: string;
}

/**
 * The figures a task's own words are written from. Anything task-shaped will do.
 *
 * The pair `retell` in `@trellis/task-engine` reads, and the pair a released
 * task carries alongside the sentences those two produced. A caller that has
 * these two has everything it needs to say what the job is, so it never has to
 * reach for the stored sentence.
 */
export interface TaskFigures {
  readonly template_id: string;
  readonly slot_values: Readonly<Record<string, SlotValue>>;
}

/**
 * A released task.
 *
 * Immutable except for `status` and `status_changed_at`, enforced in the
 * database by a column grant, a row trigger and an append-only event log rather
 * than by convention in application code.
 */
export interface Task extends TaskCopy, TaskFigures {
  readonly id: string;
  readonly garden_space_id: string;
  readonly planting_id: string | null;
  /** The task this one asks about, or null. See `TaskCandidate.subject_task_id`. */
  readonly subject_task_id: string | null;
  readonly candidate_id: string;
  readonly crop_version: number | null;
  readonly urgency: Urgency;
  readonly weather_dependent: boolean;
  readonly window_start: Date;
  readonly window_end: Date;
  readonly status: TaskStatus;
  readonly created_at: Date;
}

/** The part of a window that says when it closes. Anything window-bearing will do. */
export interface WindowClosing {
  readonly window_end: Date;
}

/** The parts of a task the window-state function reads. Anything task-shaped will do. */
export interface WindowBearing extends WindowClosing {
  readonly status: TaskStatus;
  readonly window_start: Date;
}

/**
 * One millisecond, which is the step back from a window's exclusive end to the
 * last instant that still falls inside it.
 */
const LAST_INSTANT_STEP_MS = 1;

/**
 * The last day the job can still be done on.
 *
 * A window ends at an instant, and a window closing at midnight on Wednesday
 * leaves the whole of Tuesday and none of Wednesday. So the day a gardener is
 * told about is the day the window's final instant falls on, not the day it
 * expires into.
 *
 * Read in UTC, because that is the zone the window's own ends were placed in:
 * the engine puts every window on a UTC day boundary so that a season can be
 * replayed, and `parseIsoDate` and `formatIsoDate` are the pair that keeps a
 * calendar date and its instant the same day. Reading the last instant in the
 * device's zone instead would give the day after it everywhere east of UTC,
 * which is the very defect this function exists to state once.
 *
 * It lives here rather than on either side of the wire because both sides name
 * the day: the app draws it on a task card, a window bar, a garden row and the
 * completion picker, and the engine writes it into the sentence a confirmation
 * asks. One definition is what stops two surfaces naming two different days for
 * one job.
 *
 * @param window - The task or candidate, or anything carrying a window end.
 * @returns The date in `YYYY-MM-DD` form, in UTC.
 */
export function lastUsableDate(window: WindowClosing): string {
  return formatIsoDate(new Date(window.window_end.getTime() - LAST_INSTANT_STEP_MS));
}

/**
 * Where a task sits relative to its own window at a supplied time.
 *
 * The clock is a parameter and never the wall clock. That single indirection is
 * what makes a season replayable, and replay is the only way to test a seasonal
 * product. The SQL function `task_window_state(task, at_time)` is the same
 * function in the database, with the view as the thin wrapper that passes
 * `now()`; the two must agree, and a test asserts that they do.
 *
 * Nothing is written when a deadline passes. The state is derived, so there is
 * no sweep, no scheduled job and nothing to fall behind.
 *
 * @param task - The task, or anything carrying a status and a window.
 * @param at - The instant to evaluate the window at.
 * @returns The derived window state.
 */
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

/**
 * The order the dashboard lists tasks in.
 *
 * Overdue first, then approaching, then open. This single ordering satisfies
 * the vision's "listed and ordered by urgency, to-do state, and priority" with
 * no background job at all.
 */
const WINDOW_STATE_ORDER: readonly TaskWindowState[] = [
  'overdue',
  'approaching',
  'open',
  'scheduled',
  'inactive',
];

/**
 * Compares two tasks for display order at a supplied time.
 *
 * @param left - The first task.
 * @param right - The second task.
 * @param at - The instant to derive window state at.
 * @returns A negative number when `left` sorts first, positive when `right` does.
 */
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
