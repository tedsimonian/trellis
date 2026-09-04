import { lastUsableDate, taskWindowState, type Task } from '@trellis/domain';

import { shortWeekdayName } from '../day/calendar';
import { statusRole, type StatusRole } from '../day/card';
import { weatherTag } from '../day/weather';
import { whenByWeekday } from '../season/copy';
import { LATE } from './copy';

/**
 * What is asking for something, where it is, and in what words.
 *
 * One word per row and nothing else. That is the same promise the Tasks screen
 * makes, applied to space rather than to time: a gardener with thirty plants
 * reads the same kind of row as one with three, just a longer list of them.
 *
 * A row that needs something says so in words. There is no count on any row in
 * this product, because a number on the six spaces that are perfectly fine is
 * precisely the crowding this surface exists to prevent, and because kind and
 * urgency are the same axis: the word already says which kind of pressure the
 * work is under.
 */

/** What one space or container is asking for, in the shape a row draws it. */
export interface Need {
  /** Which hue the design system gives that kind of pressure. */
  readonly role: StatusRole;
  /** The word the row carries. Never a count, and never a code. */
  readonly word: string;
}

/**
 * What one job says on a row.
 *
 * Three shapes and no more, because those are the three kinds of pressure a job
 * can be under: it is past its deadline, the weather is forcing it, or its
 * window closes on a day that can be named. Weather always carries its own word
 * rather than an icon, because an icon may replace a word only for back, close
 * and camera.
 *
 * The weather here is the two events the design system names, frost and heat,
 * and not every job the engine reads a forecast for. Watering is read off the
 * rain and hardening off is read off the temperature, and neither is closed by
 * an event: both take the named day, like every other planned job. Reading
 * `weather_dependent` instead said "Weather" over a row whose hue the same
 * change now draws green.
 *
 * The named day is `whenByWeekday`, which the season sheet already owned, and
 * it is the three-letter weekday rather than the whole word: `garden-scale.html`
 * draws `By Sat` on this very row. There were two builders of one label until
 * 2026-08-14 and they disagreed, so a garden row said `By Sunday` where the
 * sheet said `By Sun` about the same job.
 *
 * The day itself is `lastUsableDate`, which is the one place a window's end
 * instant becomes a day. This row read the end instant straight until 2026-08-18
 * and so named the day after the last one the job could be done on: a window
 * closing at midnight on Sunday leaves the whole of Saturday and none of Sunday,
 * and the card, the window bar and the completion picker all said `Sat` while
 * this row said `By Sun` about the same job.
 *
 * @param task - The job.
 * @param at - The instant the row is being drawn at.
 * @returns The need.
 */
export function needOf(task: Task, at: Date): Need {
  const role = statusRole(task, at);
  if (taskWindowState(task, at) === 'overdue') return { role, word: LATE };
  const tag = weatherTag(task);
  if (tag !== null) return { role, word: tag.word };
  return { role, word: whenByWeekday(shortWeekdayName(lastUsableDate(task))) };
}

/**
 * Which pressure outranks which, so a row shows the job that matters most.
 *
 * Frost stands above late, settled by the captain on 18 August 2026: weather you
 * cannot undo outranks a job you can catch up. The frost night passes whether or
 * not the row is read, and a window that closed yesterday is still there to be
 * worked this evening. Heat shares the hue with frost and so shares the place,
 * which is what the status line card says the shared blue is for.
 *
 * Every other pair is the ladder the design system publishes. The two cards that
 * state it, the garden plot's ring and the task card's hue ladder, both open
 * with late and so disagree with the decision above on that one pair; the garden
 * scale card's own drawn index already walks Frost above Late, so the system
 * disagrees with itself. The captain's decision is what the app follows until
 * the cards are settled, and only that pair moved.
 *
 * One order for the whole garden surface. The word on a plant's row and the word
 * on an index row are the same statement about the same jobs, so a second copy
 * of this list would be a second thing to keep in step.
 */
export const PRESSURE_ORDER: readonly StatusRole[] = ['cold', 'late', 'due', 'growth', 'rest'];

/**
 * Where a status sits on that ladder, counted from the most pressing.
 *
 * @param role - The status hue.
 * @returns Its place, which sorts ascending.
 */
export function pressureRank(role: StatusRole): number {
  return PRESSURE_ORDER.indexOf(role);
}

/** True where the first need outranks the second. */
export function outranks(candidate: Need, held: Need): boolean {
  return pressureRank(candidate.role) < pressureRank(held.role);
}

/**
 * What each plant in a space is asking for.
 *
 * A plant with more than one job open says the one under the most pressure,
 * because the trailing slot on its row is one statement and a row cannot make
 * two. That is the same rule the index row keeps about a whole space, read one
 * level down, and it reads the same ladder so the two can never disagree.
 *
 * It is keyed on the planting rather than on the container, which is where it
 * parts from what the drawn scene needed: the scene rang a container because a
 * container is a shape on a picture, and a plain list has one row per plant. A
 * job about the whole space rather than about a plant is carried by no row, and
 * nothing in the live catalogue emits one; the only task in this repository with
 * no planting is a test fixture.
 *
 * @param tasks - The jobs open in the space today.
 * @param at - The instant the rows are being drawn at.
 * @returns One need per plant that has something to say.
 */
export function needsByPlanting(tasks: readonly Task[], at: Date): ReadonlyMap<string, Need> {
  const needs = new Map<string, Need>();
  for (const task of tasks) {
    const plantingId = task.planting_id;
    if (plantingId === null) continue;
    const need = needOf(task, at);
    const held = needs.get(plantingId);
    if (held === undefined || outranks(need, held)) needs.set(plantingId, need);
  }
  return needs;
}
