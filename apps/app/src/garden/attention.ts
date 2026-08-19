import { lastUsableDate, taskWindowState, type GardenSpace, type Task } from '@trellis/domain';

import { dayAndShortMonth, shortWeekdayName } from '../day/calendar';
import { statusRole, type StatusRole } from '../day/card';
import { weatherTag } from '../day/weather';
import { whenByWeekday } from '../season/copy';
import { LATE } from './copy';
import type { GlyphPlant } from './planting';
import { plotScene, type PlotScene } from './plot';

/**
 * What is asking for something, where it is, and in what words.
 *
 * The drawing shows what needs you and a list holds the rest. That is the same
 * promise the Tasks screen makes, applied to space rather than to time, and it
 * is the rule the whole garden ladder follows: a gardener with thirty containers
 * sees the same amount on screen as one with three, just a longer list
 * underneath it.
 *
 * A row that needs something says so in words. There is no count on any row in
 * this product, because a number on the six spaces that are perfectly fine is
 * precisely the crowding the ladder exists to prevent, and because kind and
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
 * 2026-08-14 and they disagreed, so a ring said `By Sunday` where the sheet said
 * `By Sun` about the same job.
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
 * One order for the whole garden surface. The ring on a container and the word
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

/** Which container each planting sits in. */
function containerByPlanting(space: GardenSpace): ReadonlyMap<string, string> {
  return new Map(space.plantings.map((planting) => [planting.id, planting.container_id]));
}

/**
 * What each container in a space is asking for.
 *
 * A container with more than one job shows the one under the most pressure,
 * because the ring and the word are one statement and a container cannot make
 * two. A job about the whole space rather than about a plant rings nothing: it
 * belongs to the space and the cards below the picture already carry it.
 *
 * @param space - The space.
 * @param tasks - The jobs open in it today.
 * @param at - The instant the scene is being drawn at.
 * @returns One need per container that has something to say.
 */
export function needsByContainer(
  space: GardenSpace,
  tasks: readonly Task[],
  at: Date,
): ReadonlyMap<string, Need> {
  const containers = containerByPlanting(space);
  const needs = new Map<string, Need>();
  for (const task of tasks) {
    const containerId = task.planting_id === null ? undefined : containers.get(task.planting_id);
    if (containerId === undefined) continue;
    const need = needOf(task, at);
    const held = needs.get(containerId);
    if (held === undefined || outranks(need, held)) needs.set(containerId, need);
  }
  return needs;
}

/** One container with nothing to do in it, as the collapsed panel lists it. */
export interface QuietContainer {
  readonly containerId: string;
  readonly label: string;
  readonly kind: GardenSpace['containers'][number]['kind'];
  /** When its next dated thing falls, in words, or null where it has none. */
  readonly next: string | null;
  /** The same date unformatted, which is what the list is sorted on. */
  readonly nextDate: string | null;
  /** The shape of this one container, for the drawing at the head of its row. */
  readonly scene: PlotScene;
}

/**
 * The shape of one container on its own, in the same geometry the whole space
 * is drawn in.
 *
 * The scene builder already knows how to place a container of each kind; what it
 * has never been given is a space holding exactly one of them. Scoping it that
 * way is what turns the picture at the head of an index row into the picture at
 * the head of a container row, rather than a second drawing with rules of its
 * own. What is growing in it is drawn with it, which is what the same card's own
 * row thumbnails carry; nothing is asking, because a container in this panel is
 * by definition one with nothing open today.
 *
 * @param space - The space the container belongs to, for the ground it stands on.
 * @param container - The container.
 * @param plants - What is growing in each container of the space.
 * @returns A scene holding that container and nothing else.
 */
function containerScene(
  space: GardenSpace,
  container: GardenSpace['containers'][number],
  plants: ReadonlyMap<string, readonly GlyphPlant[]>,
): PlotScene {
  return plotScene({
    space: { ...space, containers: [container] },
    plants,
    asking: new Set(),
    drawnAs: 'thumbnail',
  });
}

/**
 * The soonest day anything in each container will next want something.
 *
 * Read from the season ahead rather than from today's jobs, because a container
 * in this panel is by definition one with nothing open today and so has no task
 * to take a date off. Keyed by planting on the way in, because that is what a
 * candidate carries.
 */
function nextDateByContainer(
  space: GardenSpace,
  nextByPlanting: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> {
  const containers = containerByPlanting(space);
  const soonest = new Map<string, string>();
  for (const [plantingId, date] of nextByPlanting) {
    const containerId = containers.get(plantingId);
    if (containerId === undefined) continue;
    const held = soonest.get(containerId);
    if (held === undefined || date < held) soonest.set(containerId, date);
  }
  return soonest;
}

/**
 * The containers a shortlisted scene is not drawing, newest deadline first.
 *
 * Every one of them is one tap away and none of them is hidden: the panel says
 * how many there are and what the soonest of them is, which is what turns a
 * shortlist from a truncation into a statement.
 *
 * A row states its date bare, without the word Next in front of it. The panel's
 * own sentence above the list has already said that every date under it is the
 * next thing that container wants, so `garden-scale.html` writes `20 Apr` on the
 * row and keeps `Next 20 Apr` for the index, where no sentence says it first.
 *
 * @param space - The space.
 * @param asking - The containers the scene is already drawing.
 * @param nextByPlanting - When each planting will next want something.
 * @param plants - What is growing in each container of the space.
 * @returns The rest, in the order the panel lists them.
 */
export function quietContainers(
  space: GardenSpace,
  asking: ReadonlySet<string>,
  nextByPlanting: ReadonlyMap<string, string>,
  plants: ReadonlyMap<string, readonly GlyphPlant[]>,
): readonly QuietContainer[] {
  const soonest = nextDateByContainer(space, nextByPlanting);
  const quiet: QuietContainer[] = [];
  for (const container of space.containers) {
    if (asking.has(container.id)) continue;
    const nextDate = soonest.get(container.id) ?? null;
    quiet.push({
      containerId: container.id,
      label: container.label,
      kind: container.kind,
      next: nextDate === null ? null : dayAndShortMonth(nextDate),
      nextDate,
      scene: containerScene(space, container, plants),
    });
  }
  return quiet.sort(compareByDate);
}

/** Dated rows first, soonest first, and undated ones after them in their own order. */
function compareByDate(left: { nextDate: string | null }, right: { nextDate: string | null }) {
  if (left.nextDate === right.nextDate) return 0;
  if (left.nextDate === null) return 1;
  if (right.nextDate === null) return -1;
  return left.nextDate < right.nextDate ? -1 : 1;
}
