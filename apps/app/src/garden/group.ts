import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace, Planting, PlantingStatus } from '@trellis/domain';

import { batchRowLabel, plantRowLabel } from './copy';
import { sowingClosedOn } from './sowing-closed';
import { drawnStateOf, isInTheGround, PLANNED, type DrawnState, type GrowthStage } from './stage';

/**
 * The group, which is what a tap on the garden acts on.
 *
 * The captain settled it on 9 August 2026: "Make groups interactive, so if you
 * have 12 tomatoes, then the whole tomato group is interactive, and same with
 * other groups." A group and never a plant, and the same rule for every group
 * rather than a shape one surface has and another does not.
 *
 * **Three questions about a garden count three different things, and none of
 * them is the same number.** `plantTally` counts individual plants, because it
 * answers what is in the soil and what is still waiting to go in. The
 * entitlement counts plantings as
 * records, because it is asking how much garden there is: one sowing is one
 * planting whether it holds three seedlings or thirty. This module answers the
 * third question, what a tap acts on, and the answer is the group.
 *
 * **A group is one planting**, which is one crop, in one container, sown or
 * bought on one day. It is the record that carries the count, so it is the only
 * unit a control can honestly change: a control that acted on two records at
 * once would have to decide which of them lost a plant, and no source says.
 * `garden-density.html` states the same unit for the drawing's own labels, "a
 * texture of small glyphs with a count label per planting".
 *
 * That is a change from what the chips under the picture used to be, which was
 * one per crop across the whole space, capped at two. Merging two sowings of one
 * crop is the right answer for a statement and the wrong one for a control, and
 * a cap of two left groups with no way to be reached at all. What separates two
 * sowings is how far along they are, and the plant's own row says that in
 * words.
 */

/**
 * Every one of the seven things a group's row can be saying about its crop.
 *
 * **A list at run time as well as a type**, which is the same shape the
 * generated enumerations take, because `INSTEAD_OF_A_COUNT` in `copy.ts` is
 * keyed on this and has to be provably complete. `Record<GroupState, ...>` is
 * what makes an eighth state fail to compile; this list is what makes it fail a
 * test even if somebody widens that annotation to get past the compiler.
 *
 * In the order they were added rather than in the order a plant lives them,
 * which is why `shut` and `spent` sit at the end: each one is a silence that was
 * found and closed, and keeping the list append-only means the run-time check
 * below reads as the history of what the row could not say.
 */
export const GROUP_STATES = [
  'planned',
  'sown',
  'growing',
  'finished',
  'failed',
  'shut',
  'spent',
] as const;

/** Which of the seven things a group's row is saying about its crop. */
export type GroupState = (typeof GROUP_STATES)[number];

/** One crop's plants in one container: the unit a tap acts on. */
export interface PlantGroup {
  /** The planting it is, which is the record the count lives on. */
  readonly plantingId: string;
  /** The container it stands in, which is what the row names under the crop. */
  readonly containerId: string;
  /** The crop's own name, as a gardener would say it. */
  readonly cropName: string;
  /** How many plants of it there are. */
  readonly count: number;
  /**
   * Chosen and not in yet, seed in the ground, up, over, or out of year.
   *
   * The row says all seven differently, and four of them are what it exists to
   * stop being silent about. `planned` was the first: a bed whose crops are all
   * chosen used to state nothing under its picture at all. `failed` is the
   * second: a plant the season ended without a harvest read exactly like a plant
   * that is thriving until 2026-08-21. `shut` is the third, and it is the
   * largest of them: a cantaloupe whose sowing window closed on 5 May read
   * `Cantaloupe to plant` on 31 October. `spent` is the fourth, and it is the
   * one that contradicted the picture beside it rather than saying too little.
   */
  readonly state: GroupState;
  /** What the row says: the crop, or the crop and where it has got to. */
  readonly label: string;
  /**
   * The figure the badge beside that name states, or null where there is none.
   *
   * The captain asked for it on 11 September 2026: "'What is growing here' Have
   * the plant names listed with a badge next to it showing the number of
   * plants." So the count came off `plantRowLabel` and stands beside the name
   * instead.
   *
   * **It is null wherever the label never stated a figure**, which is six of the
   * seven states, so the badge carries the claim the label already made rather
   * than a new one. A chosen crop reads `Radish to plant` and a bed nobody has
   * touched is still not counted; a sowing reads `Radish sown`, because a count
   * of seed is a claim about germination nobody can make; and the four endings
   * say what happened rather than how many it happened to.
   *
   * It is decided here rather than at either surface because both readers of a
   * group draw that name, which are `plantRows` in `screen.ts` and `growingHere`
   * in `growing-here.ts`, and two readings of one count is two lists free to
   * disagree about the same bed.
   */
  readonly shownCount: number | null;
}

/**
 * The fewest plants a group can hold.
 *
 * One, because a group of nought is not a group. Taking the last plant out of a
 * bed is removing a planting rather than counting one, it is a different act
 * with a different consequence for the plan, and no card in the design system
 * draws it. So the decrement stops here and says so by being shut, rather than
 * quietly turning a count into a deletion.
 */
export const GROUP_FLOOR = 1;

/**
 * How far one press of the counted field moves the count.
 *
 * One. `component-inputs.html` draws a stepper rather than a number pad, and a
 * stepper's step is one of whatever it counts: the panel's own specimen counts
 * pots, and half a pot is not a thing anybody owns.
 */
export const GROUP_STEP = 1;

/**
 * The count one press of the counted field leaves behind.
 *
 * Clamped at the floor and nowhere else. There is no ceiling, and that absence
 * is a decision rather than an omission: the plan meters plantings, which are
 * records, and adding a plant to a sowing adds no record. Collapsing the two
 * would meter a gardener for thinning their own bed. See `entitlement/caps.ts`.
 *
 * @param count - What the group holds now.
 * @param step - How far the press moves it, positive or negative.
 * @returns The count afterwards.
 */
export function countAfterStep(count: number, step: number): number {
  return Math.max(GROUP_FLOOR, count + step);
}

/**
 * Whether a press of the counted field would change anything.
 *
 * What the control reads to know whether it is shut. A control that answers a
 * press by doing nothing is a control the gardener presses twice.
 *
 * @param count - What the group holds now.
 * @param step - How far the press would move it.
 * @returns True where the count would stay where it is.
 */
export function stepIsSpent(count: number, step: number): boolean {
  return countAfterStep(count, step) === count;
}

/**
 * What the row says about a plant whose season is over, by the status that
 * ended it.
 *
 * **The one fact `drawnStateOf` throws away and the row has to keep.**
 * `drawnStateOf` draws all three terminal statuses as `spent` and says why: a
 * dedicated dead-plant glyph would be the interface passing judgement, so the
 * difference is left to words. It was then left to no words at all. A row is
 * words, and `data/enums/planting_status.yaml` gives it two to tell apart:
 * `harvested` is "finished and taken" and `failed` is "died or never produced".
 *
 * Exhaustive over `PlantingStatus`, so a status added to that catalogue has to
 * be answered here rather than quietly being called growing. The four that are
 * not an ending answer null, because `drawnStateOf` decides those and a second
 * opinion about them here is how one row starts contradicting itself about the
 * same plant.
 *
 * **This table is one half of the ending and never the whole of it.** A status
 * is one way a plant can be over and a growth stage is another, and the two do
 * not imply each other: `harvested` draws spent from any stage, and `senescence`
 * draws spent under any status. Treating this as the whole of it is what left
 * the six pairs `STATE_BY_GROWTH` now answers reading as plants that were up.
 */
const ENDING_BY_STATUS: Readonly<Record<PlantingStatus, GroupState | null>> = {
  planned: null,
  active: null,
  overwintering: null,
  dormant: null,
  harvested: 'finished',
  failed: 'failed',
  // "Pulled out deliberately. Distinct from `failed` because one is an outcome
  // and the other is a decision." A plant somebody pulled is finished and was
  // not lost, so it takes the same word a picked one takes. Nothing in the
  // product writes this status yet.
  removed: 'finished',
};

/**
 * What the row says about a plant whose status has not ended it, by the state
 * `drawnStateOf` gives it.
 *
 * **The fold, stated as a table so that it can be read rather than inferred.**
 * `drawnStateOf` tells five growth stages apart; a row has one line of words, so
 * the three that are really a growing plant fold onto one word and the count
 * carries the rest. That fold is deliberate and it stays.
 *
 * What was never a fold is the last row. `drawnStateOf` draws `senescence` and
 * `dormant` spent, and `garden-plant-glyphs.html` says what spent means: "the
 * growing silhouette, drained", which is "finished or lost". This table answered
 * `growing` for it until 2026-08-22, so the Garden tab drew a drained plant and
 * then counted it as one that was up. What a plant is drawn as and what it is
 * said to be are one statement about one plant, and this is the seam where they
 * were two.
 *
 * Exhaustive over `GrowthStage`, which is what `isInTheGround` narrows to, so a
 * sixth state added to `drawnStateOf` has to be given a word here rather than
 * falling through to a count.
 */
const STATE_BY_GROWTH: Readonly<Record<GrowthStage, GroupState>> = {
  sown: 'sown',
  seedling: 'growing',
  growing: 'growing',
  ready: 'growing',
  spent: 'spent',
};

/**
 * Which of the seven things a group's row says.
 *
 * Two questions in order, and the order is what decides which of the two can
 * speak. A plant that is not in the ground is either waiting or out of year, and
 * nothing about a growth stage can say which. A plant that is in the ground
 * takes the ending its own status names where it has one, because `harvested`
 * and `failed` are facts `drawnStateOf` throws away on purpose, and otherwise
 * takes the word for the state it is given.
 *
 * **A plant the calendar has shut the door on is an ending nothing but the words
 * can carry.** It is out of the ground on 1 March and out of the ground on
 * 31 October, so every other fact about it reads the same on both days and only
 * the words can say that one of those two is too late. See `sowing-closed.ts`,
 * which is the whole of the judgement.
 *
 * **A plant drawn spent whose status has not ended it is the other.** The status
 * ending and the drawn ending are two different readings and neither implies the
 * other: `harvested` draws spent whatever stage the plant stands at, and
 * `senescence` draws spent whatever the status says. Reading only the first had
 * the six pairs of status and stage where the second is true reading as plants
 * that were up and growing.
 *
 * @param planting - The planting the row is about.
 * @param closedOn - The day its last sowing window shut, or null while one is left.
 * @returns The row's state.
 */
function groupStateOf(planting: Planting, closedOn: string | null): GroupState {
  const drawn: DrawnState = drawnStateOf(planting);
  if (!isInTheGround(drawn)) return closedOn === null ? PLANNED : 'shut';
  return ENDING_BY_STATUS[planting.status] ?? STATE_BY_GROWTH[drawn];
}

/**
 * One planting as a group, or null where there is nothing to draw.
 *
 * A crop with no curated record has no name to put on a row, and that is not a
 * reason to fail to draw the rest of a bed, so the planting is dropped and the
 * rows beside it stand.
 *
 * A planting the gardener has chosen and not yet put in is a group like any
 * other. It stands nowhere yet, and it is still a crop in a container with a
 * count on it, which is exactly what a group is; refusing it left a bed whose
 * crops were all chosen with no chip row under its picture and the empty-space
 * sentence over it.
 */
function groupOf(
  planting: Planting,
  crop: CropRecord | undefined,
  where: { readonly ordinal: number; readonly closedOn: string | null },
): PlantGroup | null {
  if (crop === undefined) return null;
  const state = groupStateOf(planting, where.closedOn);
  const label = plantRowLabel(crop.common_name, state);
  return {
    plantingId: planting.id,
    containerId: planting.container_id,
    cropName: crop.common_name,
    count: planting.quantity,
    state,
    shownCount: state === COUNTED ? planting.quantity : null,
    label:
      where.ordinal === NOT_A_BATCH
        ? label
        : batchRowLabel(label, planting.started_on, where.ordinal),
  };
}

/**
 * The one state whose row states a figure, and so the one that draws a badge.
 *
 * Up and growing. Every other state says what has happened to the plant instead,
 * and `INSTEAD_OF_A_COUNT` in `copy.ts` is the other half of that same reading:
 * the badge carries the claim the label already made rather than a new one.
 */
const COUNTED: GroupState = 'growing';

/**
 * The ordinal a planting whose crop stands alone in its container is given.
 *
 * Nought, because a lone sowing is not a batch of anything and naming it one
 * would be the list inventing a distinction the bed does not have. It is also
 * what keeps every bed with one planting per crop reading exactly as it did.
 */
const NOT_A_BATCH = 0;

/**
 * The plantings in a space, grouped by the container and crop they share.
 *
 * @param space - The space.
 * @returns The planting identifiers of each crop in each container, in order.
 */
function plantingsByCropAndContainer(space: GardenSpace): ReadonlyMap<string, readonly string[]> {
  const held = new Map<string, string[]>();
  for (const planting of space.plantings) {
    const key = `${planting.container_id}\u0000${planting.crop_slug}`;
    const ids = held.get(key) ?? [];
    ids.push(planting.id);
    held.set(key, ids);
  }
  return held;
}

/**
 * Which batch of its own crop each planting is, where its container holds more
 * than one of them.
 *
 * Counted per container and per crop, because that is the bed a gardener is
 * looking at: two sowings of radish in one bed are batches of each other, and a
 * radish in the bed and a radish in a pot are two different places.
 *
 * @param space - The space.
 * @returns The ordinal of each planting that is one of several, from one.
 */
function batchOrdinals(space: GardenSpace): ReadonlyMap<string, number> {
  const ordinals = new Map<string, number>();
  for (const ids of plantingsByCropAndContainer(space).values()) {
    if (ids.length < 2) continue;
    ids.forEach((id, index) => ordinals.set(id, index + 1));
  }
  return ordinals;
}

/**
 * Every group in a space, in the order the gardener planted them.
 *
 * All of them and never a shortlist. A cap would leave a group with no way to be
 * reached, which is the one thing the captain's decision rules out: the same
 * rule for every group, with none left as a special case.
 *
 * **The cell and the day are here because one of the seven states is a fact about
 * the calendar rather than about the bed.** Neither is read from a clock: the
 * day arrives as the same `YYYY-MM-DD` every other surface works in, which is
 * what stops two tabs disagreeing about what day it is.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @param climate - The cell being planned against, terrain guard already applied.
 * @param today - The day being drawn, in `YYYY-MM-DD` form.
 * @returns One group per planting the gardener has a curated crop for.
 */
export function plantGroups(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  climate: ClimateCell,
  today: string,
): readonly PlantGroup[] {
  const ordinals = batchOrdinals(space);
  const groups: PlantGroup[] = [];
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    const group = groupOf(planting, crop, {
      ordinal: ordinals.get(planting.id) ?? NOT_A_BATCH,
      closedOn: sowingClosedOn(planting, crop, climate, space.exposure, today),
    });
    if (group !== null) groups.push(group);
  }
  return groups;
}

/**
 * The group one identifier names, or null where the space no longer holds it.
 *
 * Null rather than a throw, because a screen can outlive the group under it: a
 * gardener standing on the plant or on the form that adds more to it when the
 * season is replaced is looking at a planting that is not there, and closing it
 * is the honest answer.
 *
 * @param groups - The groups in the space.
 * @param plantingId - Which one.
 * @returns The group, or null.
 */
export function groupNamed(groups: readonly PlantGroup[], plantingId: string): PlantGroup | null {
  return groups.find((group) => group.plantingId === plantingId) ?? null;
}
