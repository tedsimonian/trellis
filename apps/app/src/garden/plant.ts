import type { GardenSpace, HeldNote, Task } from '@trellis/domain';

import type { Garden } from './garden';
import { groupNamed, plantGroups } from './group';
import { containerNameUnder } from './naming';
import { waitingToSow, type WaitingToSow } from './sowing-opens';

/**
 * One plant, opened.
 *
 * The captain's playtest of 3 September 2026 asked for two things at once: less
 * on the space at rest, and a plant that opens for more. This is the second of
 * them, and the two are one change rather than two, because what the space stops
 * saying has to be somewhere a gardener can still reach.
 *
 * It answers what this plant is and how it is doing, and nothing else. What it
 * needs to grow in is `setup.ts`, because that is a list about a whole bed and a
 * gardener works through it in one sitting; where it stands is a row on the bed's
 * own settings. So this screen states the plant, what is open on it today, and
 * what the calendar is holding it for, which are the three things a gardener
 * standing in front of it can act on.
 *
 * Every figure on it is read off a module that already decides it: `group.ts`
 * for what the plant is, `sowing-opens.ts` for the days a sowing is waiting on,
 * and the day's own jobs for what is open. Nothing is derived twice, so the
 * plant's screen and the bed's list can never disagree about the same plant.
 */

/** One plant, as its own screen states it. */
export interface PlantDetail {
  readonly spaceId: string;
  readonly plantingId: string;
  /** The bed it stands in, which is what the bar over the screen says. */
  readonly spaceName: string;
  /** The crop's own name, which is the heading. */
  readonly cropName: string;
  /**
   * How far along it is, in the same words the bed's own list says.
   *
   * `PlantGroup.label` and never a second wording of it: a gardener who tapped a
   * row reading `Radish, 12` and met a screen calling it something else would be
   * reading two claims about one plant.
   */
  readonly label: string;
  /** Which thing in the bed it stands in, or null where the bed holds one. */
  readonly where: string | null;
  /** How many plants stand in it, which is what the counted field moves. */
  readonly count: number;
  /**
   * The jobs open in it today, in the order the day released them.
   *
   * Every one of them rather than the day's first few, because this screen does
   * not pace the work: the Tasks screen is what decides how much a gardener is
   * asked for in a morning, and a plant's own screen is where they came to find
   * out what it wants.
   */
  readonly tasks: readonly Task[];
  /**
   * The two days its sowing is waiting on, or null where nothing is waiting.
   *
   * The crop's own line rather than the planting's, because that is what
   * `waitingToSow` decides: two sowings of one crop in one bed wait on one
   * window, and the day it opens is a fact about the crop and the place.
   */
  readonly waiting: WaitingToSow | null;
}

/** The jobs open on one plant, in the order the day handed them over. */
function tasksOn(tasks: readonly Task[], plantingId: string): readonly Task[] {
  return tasks.filter((task) => task.planting_id === plantingId);
}

/**
 * What the calendar is holding this plant's sowing for, or null.
 *
 * @param space - The bed it stands in.
 * @param garden - The garden, for the curated record behind the crop.
 * @param cropSlug - The crop the plant is.
 * @param held - What the day held back, from the season wire.
 * @returns The line, or null.
 */
function waitingFor(
  space: GardenSpace,
  garden: Garden,
  cropSlug: string,
  held: readonly HeldNote[],
): WaitingToSow | null {
  const waiting = waitingToSow(space, garden.crops, held);
  return waiting.find((line) => line.cropSlug === cropSlug) ?? null;
}

/**
 * One plant's screen, or null where the garden no longer holds it.
 *
 * Null rather than a throw, for the reason `groupNamed` answers null: the screen
 * is a route, so it can be standing when the plant under it goes, and the caller
 * draws what it draws for a thing that is not here any more.
 *
 * @param space - The bed the plant stands in.
 * @param garden - The garden it belongs to, for the crop records behind it.
 * @param plantingId - Which plant the screen is about.
 * @param tasks - The jobs open in the bed today.
 * @param context - The day being spoken for, and what it held back.
 * @returns The screen, or null.
 */
export function plantDetail(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  tasks: readonly Task[],
  context: { readonly shown: string; readonly held: readonly HeldNote[] },
): PlantDetail | null {
  const groups = plantGroups(space, garden.crops, garden.climate, context.shown);
  const group = groupNamed(groups, plantingId);
  if (group === null) return null;
  const planting = space.plantings.find((held) => held.id === plantingId);
  return {
    spaceId: space.id,
    plantingId,
    spaceName: space.name,
    cropName: group.cropName,
    label: group.label,
    where: containerNameUnder(space, group.containerId),
    count: group.count,
    tasks: tasksOn(tasks, plantingId),
    waiting:
      planting === undefined ? null : waitingFor(space, garden, planting.crop_slug, context.held),
  };
}
