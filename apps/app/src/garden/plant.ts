import type { GardenSpace, HeldNote, Task, UnitPreferences } from '@trellis/domain';

import { containerRowFor } from './containers';
import type { Garden } from './garden';
import { groupNamed, plantGroups } from './group';
import { containerStoodIn } from './naming';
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
 *
 * The captain played it on 11 September 2026 and asked for three more things on
 * it: where the plant is, said first; the container's own settings, reached from
 * here rather than found somewhere else; and a way to add more that tells the
 * gardener what adding will do to the container before it commits. So the screen
 * now says the bed and the thing in the bed on one line at the top, carries the
 * container's own row into the settings that already exist, and hands the count
 * to a form of its own.
 */

/** The thing in the bed a plant stands in, as this screen states it. */
export interface PlantContainer {
  /** Which container it is, which is what the settings route is opened with. */
  readonly containerId: string;
  /** What the gardener calls it, which is what the top line says. */
  readonly label: string;
  /**
   * Its size, and whether anything is standing in it.
   *
   * The bed's own list of containers writes this sentence, and this screen reads
   * it rather than writing a second one, so the row a gardener meets here and the
   * row they meet one level up say the same thing about one container.
   */
  readonly caption: string;
}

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
  /**
   * The thing in the bed it stands in, or null where the bed does not hold it.
   *
   * Never elided. `containerNameUnder` says nothing on a bed of one record,
   * because the two lists that read it are drawn under a heading that has already
   * named the bed; this screen is not a list and has no such heading, so the
   * container is named here whatever else the bed holds.
   */
  readonly container: PlantContainer | null;
  /** How many plants stand in it, which this screen states and `Add more` moves. */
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
   * This plant's own line and never the crop's, because the day holds a sowing
   * back for one planting: a batch already sown has nothing to wait for, and the
   * batch beside it in the same bed may still be held.
   */
  readonly waiting: WaitingToSow | null;
}

/**
 * The thing in the bed this plant stands in.
 *
 * Two readings of one container rather than one, because the name and the size
 * are owned by two different modules: `containerStoodIn` is the naming card's own
 * word for the thing, and the caption is the row the bed's list of containers
 * already writes. Null where either says the bed does not hold it, which is a
 * garden `gardenSpaceSchema` has already refused rather than a case to guess at.
 *
 * @param space - The bed.
 * @param containerId - The container the plant names.
 * @param units - The gardener's two settings.
 * @returns The container, or null.
 */
function containerOf(
  space: GardenSpace,
  containerId: string,
  units: UnitPreferences,
): PlantContainer | null {
  const label = containerStoodIn(space, containerId);
  const row = containerRowFor(space, containerId, units);
  if (label === null || row === null) return null;
  return { containerId, label, caption: row.caption };
}

/** The jobs open on one plant, in the order the day handed them over. */
function tasksOn(tasks: readonly Task[], plantingId: string): readonly Task[] {
  return tasks.filter((task) => task.planting_id === plantingId);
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
 * @param context - The day being spoken for, what it held back, and the
 *   gardener's two unit settings, which the container's own row is sized in.
 * @returns The screen, or null.
 */
export function plantDetail(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  tasks: readonly Task[],
  context: {
    readonly shown: string;
    readonly held: readonly HeldNote[];
    readonly units: UnitPreferences;
  },
): PlantDetail | null {
  const groups = plantGroups(space, garden.crops, garden.climate, context.shown);
  const group = groupNamed(groups, plantingId);
  if (group === null) return null;
  return {
    spaceId: space.id,
    plantingId,
    spaceName: space.name,
    cropName: group.cropName,
    label: group.label,
    container: containerOf(space, group.containerId, context.units),
    count: group.count,
    tasks: tasksOn(tasks, plantingId),
    waiting: waitingToSow(space, garden.crops, context.held, plantingId),
  };
}
