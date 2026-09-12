import { lastUsableDate, taskWindowState, type Task, type WindowClosing } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import { daysBetween, shortDate, windowDateOf } from './calendar';
import { WINDOW_NAME_BY_FAMILY, daysLeftSentence, daysPastSentence } from './copy';
import { weatherTag } from './weather';

/**
 * The window bar, as numbers.
 *
 * The design system's rule for this component is that nobody converts a date
 * into a duration: the track is the whole window, the hatched part behind the
 * notch is time already spent, and the solid part ahead of it is literally how
 * long is left. So this module turns two instants and a clock into three
 * fractions and one sentence, and the drawing does nothing but place them.
 */

/** Which status hue fills the bar. The kind of pressure, never a severity score. */
export type WindowFill = 'growth' | 'due' | 'cold';

/**
 * The share of a window that has to be spent before the fill turns ochre.
 *
 * Three quarters, from the window bar card: "Past three quarters spent the fill
 * switches to ochre. That is the only automatic colour change in the system."
 *
 * Exported because the card's own status rule turns at the same point and the
 * two are the same statement drawn twice. There were two copies of this number
 * until 16 August 2026.
 */
export const CLOSING_FROM_SPENT_SHARE = 0.75;

/** The whole track, as a share. */
const WHOLE_TRACK = 1;

/** Milliseconds in one day, for sizing the hatch that marks a window's stop. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** A window bar, ready to draw. */
export interface WindowBar {
  /** Where the window opened, as the left end of the track states it. */
  readonly startLabel: string;
  /** Where it closes, as the right end states it. */
  readonly endLabel: string;
  /** The share of the track already spent, 0 to 1. The notch sits here. */
  readonly spent: number;
  /** Which hue fills the part still ahead. */
  readonly fill: WindowFill;
  /**
   * The share of the track the weather event covers, 0 to 1, or null where
   * nothing weather-shaped closes this window.
   *
   * The hatch is not decoration: it is the frost or the heat run, drawn where it
   * falls. A weather task's window is bounded so that it closes as the event
   * arrives, so the event is the window's final day.
   */
  readonly closingHatch: number | null;
  /** How much slack is left, in words. */
  readonly sentence: string;
  /**
   * The word for this window, which the legend writes at its trailing end.
   *
   * The legend is a two-ended row and this is the other end of it: `12 days
   * left` against `Sowing window`. It is read off the family the engine already
   * decided rather than off anything a surface knows, so the same job is named
   * the same word on the day, in the task detail view and on a garden card.
   */
  readonly name: string;
}

/** The share of the window that falls on its last day, which is where the event is. */
function closingHatchShare(task: Task): number {
  const length = task.window_end.getTime() - task.window_start.getTime();
  return length <= MILLISECONDS_PER_DAY ? WHOLE_TRACK : MILLISECONDS_PER_DAY / length;
}

/** The share of the window already behind the gardener, clamped to the track. */
export function spentShare(task: Task, at: Date): number {
  const length = task.window_end.getTime() - task.window_start.getTime();
  if (length <= 0) return WHOLE_TRACK;
  const elapsed = at.getTime() - task.window_start.getTime();
  return Math.min(WHOLE_TRACK, Math.max(0, elapsed / length));
}

/**
 * Which hue fills the bar: weather, a closing window, or routine work.
 *
 * The weather is the two events the design system names rather than every job
 * the engine reads a forecast for, which is the same test the card's own status
 * makes. See `./weather`, which is where both of them ask it.
 */
export function windowFill(task: Task, spent: number): WindowFill {
  if (weatherTag(task) !== null) return 'cold';
  return spent >= CLOSING_FROM_SPENT_SHARE ? 'due' : 'growth';
}

/**
 * Whole days from the day being shown to the last day the job can be done.
 *
 * Counted between calendar days rather than between instants, because "3 days
 * left" is a promise about days and not about a rolling 72 hours. The last day
 * is `lastUsableDate` in `@trellis/domain`, which is the one place a window's
 * end instant becomes a day; counting to the end instant itself would be a day
 * out, and every reader that names the deadline would then disagree with the
 * one that draws it.
 *
 * Exported because the status kicker above the card names the same deadline in
 * words, and because the day's own ordering asks the same question of a
 * candidate that has not been written into a task yet. The kicker, the bar
 * under it and the rank the job takes are three statements about one window, so
 * they count it once.
 *
 * @param task - The released task, or anything carrying a window end.
 * @param at - The instant the day is being drawn at.
 * @returns Whole days left, negative once the window has closed.
 */
export function daysLeft(task: WindowClosing, at: Date): number {
  return daysBetween(windowDateOf(at), lastUsableDate(task)) ?? 0;
}

/**
 * The bar for one task, or null when there is no length left to draw.
 *
 * An overdue task has no bar. A bar whose remaining length is zero says nothing,
 * so the card states the sentence instead and stays where the window ended.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The bar, or null for a task whose window has closed.
 */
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

/**
 * What an overdue card says where its bar would have been.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The sentence, such as "Still open, 2 days past".
 */
export function overdueSentence(task: Task, at: Date): string {
  return daysPastSentence(-daysLeft(task, at));
}

/**
 * The same sentence, or null where the card has nothing to say instead of a bar.
 *
 * A card draws its window bar, or the sentence a closed window leaves behind, or
 * nothing at all. The third case used to be unreachable in a list, because the
 * only card that drew no bar there was one whose window had closed, so the
 * sentence could be stated whenever the bar was absent. It is reachable from 31
 * August 2026: the two questions `isConfirmation` names draw no bar at any point
 * in their windows, and stating "Still open, closed today" over a question with
 * four days left would be the card inventing a deadline it has just refused to
 * draw. Which two those are and why the bar is withheld are `task-card.tsx`'s to
 * state, and the third question the engine asks is not one of them.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The sentence, or null while the window is still open.
 */
export function overdueLine(task: Task, at: Date): string | null {
  return taskWindowState(task, at) === 'overdue' ? overdueSentence(task, at) : null;
}
