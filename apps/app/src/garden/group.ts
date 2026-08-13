import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting } from '@trellis/domain';

import { FORM_BY_KIND, type ContainerForm } from './container-form';
import { plantChip } from './copy';
import { growthStageOf } from './stage';

/**
 * The group, which is what a tap on the garden acts on.
 *
 * The captain settled it on 9 August 2026: "Make groups interactive, so if you
 * have 12 tomatoes, then the whole tomato group is interactive, and same with
 * other groups." A group and never a plant, and the same rule for every group
 * rather than a shape one surface has and another does not.
 *
 * **Three questions about a garden count three different things, and none of
 * them is the same number.** The drawing counts individual plants, because it is
 * asking how crowded the picture is: `garden-density.html` decides how to draw a
 * bed from how many plants stand in it. The entitlement counts plantings as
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
 * sowings is how far along they are, and the drawing already shows that.
 */

/** One crop's plants in one container: the unit a tap acts on. */
export interface PlantGroup {
  /** The planting it is, which is the record the count lives on. */
  readonly plantingId: string;
  /** The container it stands in, which decides the glyph the chip carries. */
  readonly containerId: string;
  /** The crop's own name, as a gardener would say it. */
  readonly cropName: string;
  /** How many plants of it there are. */
  readonly count: number;
  /** True while nothing of it is above ground, which the chip draws differently. */
  readonly sown: boolean;
  /** What it is standing in, which is the glyph the chip carries. */
  readonly form: ContainerForm;
  /** What the chip says: a crop and a count, or a crop and the fact it is sown. */
  readonly label: string;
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
 * One planting as a group, or null where there is nothing to draw.
 *
 * The same two refusals `plantsOf` makes, and for the same reasons: a planting
 * the gardener has chosen and not yet started stands nowhere, and a crop with no
 * curated record has no name to put on a chip. Neither is a reason to fail to
 * draw the rest of a bed.
 */
function groupOf(
  planting: Planting,
  crop: CropRecord | undefined,
  form: ContainerForm | undefined,
): PlantGroup | null {
  const stage = growthStageOf(planting);
  if (stage === null || crop === undefined || form === undefined) return null;
  const sown = stage === 'sown';
  return {
    plantingId: planting.id,
    containerId: planting.container_id,
    cropName: crop.common_name,
    count: planting.quantity,
    sown,
    form,
    label: plantChip(crop.common_name, planting.quantity, sown),
  };
}

/**
 * How each container in a space is looked at, keyed by its identifier.
 *
 * Every planting names a container the space really holds, because the schema's
 * own cross-field check refuses a space where it does not, so a lookup that
 * missed would be a garden that could not exist.
 */
function formsByContainer(space: GardenSpace): ReadonlyMap<string, ContainerForm> {
  return new Map(space.containers.map((container) => [container.id, FORM_BY_KIND[container.kind]]));
}

/**
 * Every group in a space, in the order the gardener planted them.
 *
 * All of them and never a shortlist. A cap would leave a group with no way to be
 * reached, which is the one thing the captain's decision rules out: the same
 * rule for every group, with none left as a special case.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns One group per planting that has something in the ground.
 */
export function plantGroups(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
): readonly PlantGroup[] {
  const forms = formsByContainer(space);
  const groups: PlantGroup[] = [];
  for (const planting of space.plantings) {
    const group = groupOf(
      planting,
      crops.get(planting.crop_slug),
      forms.get(planting.container_id),
    );
    if (group !== null) groups.push(group);
  }
  return groups;
}

/**
 * The group one identifier names, or null where the space no longer holds it.
 *
 * Null rather than a throw, because a sheet can outlive the group under it: a
 * gardener with the counted field open when the season is replaced has a sheet
 * about a planting that is not there, and closing it is the honest answer.
 *
 * @param groups - The groups in the space.
 * @param plantingId - Which one.
 * @returns The group, or null.
 */
export function groupNamed(groups: readonly PlantGroup[], plantingId: string): PlantGroup | null {
  return groups.find((group) => group.plantingId === plantingId) ?? null;
}
