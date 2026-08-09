import type { TypeToken } from '@trellis/design-tokens';
import { taskWindowState, type Task } from '@trellis/domain';
import { TEMPLATES_BY_ID } from '@trellis/task-engine';

import { WEATHER_TAGS } from './copy';
import { spentShare } from './window';

/**
 * A task card, as decisions rather than as drawing.
 *
 * The design system's rule for this component is that kind and urgency are the
 * same axis, so there is no urgency badge anywhere in the product: the status
 * ladder is ordered by the kind of pressure a job is under, and that already
 * says how much it matters. This module is that mapping, and the card component
 * reads it rather than working it out again.
 */

/** The status hues, as the design system names them. */
export type StatusRole = 'late' | 'cold' | 'due' | 'growth' | 'rest';

/**
 * The share of a window that has to be spent before a routine job's rule turns
 * ochre. The same threshold the window bar's fill uses, because they are the
 * same statement drawn twice.
 */
const CLOSING_FROM_SPENT_SHARE = 0.75;

/** The urgency the design system draws with a large headline and the action inline. */
const INTERRUPT_URGENCY = 5;

/**
 * Which hue the card's status rule carries.
 *
 * Straight from the task card: rust is late, blue is weather you cannot argue
 * with, ochre is a window closing, green is routine, slate is a deliberate hold.
 * Frost and heat are both weather nobody argues with, so both take the blue.
 *
 * @param task - The released task.
 * @param at - The instant the day is being drawn at.
 * @returns The status role, which is a colour role prefix in the token set.
 */
export function statusRole(task: Task, at: Date): StatusRole {
  if (taskWindowState(task, at) === 'overdue') return 'late';
  if (task.weather_dependent) return 'cold';
  return spentShare(task, at) >= CLOSING_FROM_SPENT_SHARE ? 'due' : 'growth';
}

/**
 * Which step of the type scale the headline is set at.
 *
 * Urgency 5 means irreversible loss inside a day, and the card gives it the
 * large headline. Everything else takes the step the scale names for a task card
 * headline on the day.
 *
 * @param task - The released task.
 * @returns The scale step.
 */
export function headlineStep(task: Task): TypeToken {
  return task.urgency >= INTERRUPT_URGENCY ? 'actionTitle' : 'titleLarge';
}

/**
 * The word naming the weather that closes this window, or null where none does.
 *
 * An icon may replace a word only for back, close and camera, so weather always
 * carries its word. The family is what the engine already decided, and the
 * template is what still knows it once a task has been synthesised.
 *
 * @param task - The released task.
 * @returns The tag, or null.
 */
export function weatherTag(task: Task): string | null {
  const family = TEMPLATES_BY_ID.get(task.template_id)?.family;
  return family === undefined ? null : (WEATHER_TAGS[family] ?? null);
}
