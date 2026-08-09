import type { ForecastDay, Task, UnitPreferences } from '@trellis/domain';

import { dayBounds, instantWithinDay } from './calendar';
import { buildDay, type DayStack, type NextThing } from './day';
import { dayOf, lastDate, weatherOf, type Season } from './season';

/**
 * The Tasks screen, as a value.
 *
 * Four states cover every day of a season and they differ only in what fills the
 * stage: the header, the progress row and the footer keep their positions in all
 * of them, so the screen never reflows between days. Three more say that what is
 * on the stage is not as fresh as it should be.
 *
 * Everything here is a pure function of a season, a clock and what the gardener
 * has already answered. That is what makes the states testable without a device,
 * and it is why the screen itself has no conditions of its own beyond drawing
 * whichever one it was handed.
 */

/** How the gardener answered one job. Both answers advance the stack. */
export type Answer = 'done' | 'not-today';

/** What the gardener has answered on one day, keyed by task identifier. */
export type Answers = Readonly<Record<string, Answer>>;

/** One segment of the day progress row. */
export interface ProgressSegment {
  /** True once the job it stands for has been answered. */
  readonly filled: boolean;
  /** True for a weather-forced job, which is the only time the row carries a hue. */
  readonly weather: boolean;
}

/** What fills the stage. */
export type Stage =
  | { readonly kind: 'working'; readonly task: Task; readonly interrupt: boolean }
  | { readonly kind: 'finished'; readonly done: number; readonly heldBack: number }
  | { readonly kind: 'rest' };

/**
 * What the app is showing that it could not check.
 *
 * Never an error, never a code. Each one states what is true, says when it was
 * true, and gets out of the way.
 */
export type Notice =
  | { readonly kind: 'offline'; readonly lastKnown: string }
  | { readonly kind: 'stale'; readonly lastKnown: string }
  | { readonly kind: 'failed' };

/** The whole screen. */
export interface DayScreen {
  /** The day being shown, which is today whenever the season knows about today. */
  readonly date: string;
  /**
   * The instant every window state on this screen is derived at.
   *
   * Carried rather than recomputed, because the card and its window bar both
   * need it and two halves of one screen must never disagree about the time.
   */
  readonly at: Date;
  /** The weather for that day, or null where the recording says nothing. */
  readonly weather: ForecastDay | null;
  readonly stage: Stage;
  readonly progress: readonly ProgressSegment[];
  /** Everything the day is not showing, as a count of distinct jobs. */
  readonly heldBack: number;
  /** The next dated thing, which the finished and quiet days end on. */
  readonly next: NextThing | null;
  readonly notice: Notice | null;
}

/** Whether the app could reach anything the last time it tried. */
export type Reachability = 'reachable' | 'unreachable' | 'unknown';

/** Everything the screen is derived from. */
export interface DayInput {
  readonly season: Season;
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /** The instant the phone read off its clock, once, at the edge. */
  readonly clock: Date;
  readonly units: UnitPreferences;
  readonly answers: Answers;
  readonly reachability: Reachability;
  /** True when something the gardener asked for could not be saved. */
  readonly saveFailed: boolean;
}

/**
 * The day the app can actually show.
 *
 * Today, whenever the season reaches that far. Otherwise the last day it knows
 * about, which is the honest answer: the app is showing what it knew, and the
 * notice below says so.
 */
function shownDate(season: Season, today: string): string | null {
  return dayOf(season, today) === null ? lastDate(season) : today;
}

/** Which of the three notices applies, in the order they outrank each other. */
function noticeFor(input: DayInput, shown: string): Notice | null {
  if (input.saveFailed) return { kind: 'failed' };
  if (input.reachability === 'unreachable') return { kind: 'offline', lastKnown: shown };
  return shown === input.today ? null : { kind: 'stale', lastKnown: shown };
}

/** One segment per job, filled as each is answered. */
function progressOf(stack: DayStack, answers: Answers): readonly ProgressSegment[] {
  return stack.tasks.map((task) => ({
    filled: answers[task.id] !== undefined,
    weather: task.weather_dependent,
  }));
}

/** The first job the gardener has not answered yet. */
function currentTask(stack: DayStack, answers: Answers): Task | null {
  return stack.tasks.find((task) => answers[task.id] === undefined) ?? null;
}

/** How many jobs were marked done rather than deferred. */
function doneCount(stack: DayStack, answers: Answers): number {
  return stack.tasks.filter((task) => answers[task.id] === 'done').length;
}

/** What fills the stage: a job, a confirmation, or the statement that there is none. */
function stageOf(stack: DayStack, answers: Answers): Stage {
  if (stack.tasks.length === 0) return { kind: 'rest' };
  const task = currentTask(stack, answers);
  if (task === null) {
    return { kind: 'finished', done: doneCount(stack, answers), heldBack: stack.heldBack };
  }
  return { kind: 'working', task, interrupt: task.weather_dependent };
}

/** The empty stack a day the season has never heard of produces. */
function emptyStack(date: string): DayStack {
  return { date, tasks: [], heldBack: 0, next: null };
}

/**
 * Builds the whole screen.
 *
 * @param input - The season, the clock, the settings and what has been answered.
 * @returns The screen, ready to draw.
 */
export function dayScreen(input: DayInput): DayScreen {
  const shown = shownDate(input.season, input.today) ?? input.today;
  const at = instantWithinDay(shown, input.clock) ?? dayBounds(shown)?.from ?? input.clock;
  const stack = buildDay(input.season, shown, at, input.units) ?? emptyStack(shown);
  return {
    date: shown,
    at,
    weather: weatherOf(input.season, shown),
    stage: stageOf(stack, input.answers),
    progress: progressOf(stack, input.answers),
    heldBack: stack.heldBack,
    next: stack.next,
    notice: noticeFor(input, shown),
  };
}
