import {
  bedGrowingAreaCm2,
  mediaForContainer,
  type Container,
  type ContainerKind,
  type GrowingMedium,
} from '@trellis/domain';

import type { CropRecord } from '@trellis/crop-schema/pure';

/**
 * What one container can hold of one crop, as one judgement.
 *
 * The captain asked for it on 11 September 2026: "it has to be concise since
 * each container can hold only so many plants based on that plants planting
 * guide and spacing rules, depth rules, and material requirements", and "that
 * number has to be based on: a. what container it is in, and b. how much space
 * is available to plant for that container."
 *
 * It is one function rather than one per surface because four surfaces ask the
 * same question and would otherwise each answer it: the crop shortlist refusing
 * a crop the bed cannot hold, the flow that adds a plant choosing which
 * container it goes in, the card that asks which container to move a plant to,
 * and the catalogue's own condition matrix. A gardener told a bed is deep enough
 * on one screen and too shallow on the next is being told the product cannot
 * count.
 *
 * ---------------------------------------------------------------------------
 * Four conditions, and only two of them refuse.
 * ---------------------------------------------------------------------------
 *
 * **Material** is the kind of container the crop's own record names, which is
 * `suitability.container_kinds`. A hard gate: a crop that names no windowsill
 * tray does not go in one at any count.
 *
 * **Depth** is `suitability.container_depth_min_cm` against the container's own
 * usable rooting depth. A hard gate rather than a quantity, because a radish in
 * a five centimetre tray does not grow a shallower radish, it grows no radish.
 *
 * **Room** is the count, and it is the one condition that carries a figure: the
 * ground the container offers divided by the square one plant of this crop
 * stands in, shared between the crops already in it, rounded down. A container
 * with no room left is full rather than wrong, so it does not refuse the crop.
 *
 * **Fill** is what the captain called the material requirement, and it is a
 * condition rather than a number: the crop's curated `medium.media` allow-list
 * against what the gardener said is actually in the container. It never refuses,
 * for two reasons. `containers.growing_medium` is optional and absent means the
 * gardener has not said rather than meaning anything about the fill, so the
 * honest third answer is that nobody knows. And a fill that fights the crop is
 * something the product may state and may not overrule: "the app may say a plant
 * is a poor fit or impossible here, and must still let them plant it."
 *
 * ---------------------------------------------------------------------------
 * Why the conditions are answers rather than sentences.
 * ---------------------------------------------------------------------------
 *
 * Nothing here writes a word a gardener reads, which is what lets the catalogue
 * draw them the way the captain's own convention asks for: "The catalogue states
 * conditions, not prose: a fixed set of growing conditions shown met or unmet,
 * the way a pricing table shows what a plan includes." The set is fixed in
 * `CAPACITY_CONDITIONS` and the verdicts are a closed vocabulary, so a surface
 * draws the table by walking that list and a fifth condition reaches every
 * surface at once rather than one at a time.
 *
 * ---------------------------------------------------------------------------
 * The four answers are independent, and that is what makes the table worth
 * drawing.
 * ---------------------------------------------------------------------------
 *
 * Each condition answers its own question about the pairing and none of them is
 * read through another, so a bed too shallow for a carrot still reports the room
 * it really has and the fill it really holds. Collapsing them would say the same
 * refusal four times and leave a gardener unable to tell a bed that is the wrong
 * shape from one that is merely full. What composes them is `holdsTheCrop`,
 * which is the two hard gates and nothing else.
 */

/**
 * One container, as every condition asked about it is answered from.
 *
 * Three facts rather than the two hard gates' own two, because the fill is a
 * condition in its own right and it is a fact about the same container. Keeping
 * the medium out would leave a second shape carrying it, and two shapes for one
 * container is two places for them to disagree about a bed the gardener can
 * see; `apps/app/src/onboarding/conditions.ts` reads all three off this one.
 */
export interface ContainerFacts {
  /** What the container is, which is what the crop's own record names or does not. */
  readonly kind: ContainerKind;
  /** Usable rooting depth, in centimetres, which is the unit the schema holds. */
  readonly depthCm: number;
  /**
   * What the gardener said is in it, or absent where nobody has said.
   *
   * Optional for the reason `containers.growing_medium` is optional on the
   * account: absent means the question was not asked, and setting up does not
   * ask it at all, so filling it in would be the product inventing the one
   * container field where a wrong assumption costs the crop. `fillVerdict`
   * reads that silence as silence rather than as the wrong fill.
   *
   * Written `| undefined` beside the `?` because this workspace sets
   * `exactOptionalPropertyTypes`, so a caller holding an optional field of its
   * own hands it straight over rather than spreading it in conditionally.
   */
  readonly growingMedium?: GrowingMedium | undefined;
}

/**
 * One container as the conditions see it.
 *
 * One mapping rather than one per surface. It was written out at each of the
 * places a stored container meets a condition, which is adding a plant to a
 * bed, moving one between containers and naming what is already growing in one,
 * so the day the comparison learned to read a container's fill was a day three
 * copies had to learn it and two of them would have been missed.
 *
 * @param container - The container record.
 * @returns Its kind, its depth, and whatever it is filled with.
 */
export function containerFactsOf(container: Container): ContainerFacts {
  return {
    kind: container.kind,
    depthCm: container.depth_cm,
    growingMedium: container.growing_medium,
  };
}

/**
 * How far a container may fall short of a crop's stated minimum and still be
 * that depth.
 *
 * Not a tolerance on the garden, and not a margin for error. It is the width of
 * the two roundings that stand between the source and this comparison, and
 * without it the product refuses a bed for being the depth it was asked for.
 *
 * Every curated `container_depth_min_cm` is a whole inch from an extension
 * source, held in centimetres to one decimal place: NC State's twelve inches is
 * 30.48 and the record says 30.5, and its twenty-four inches is 60.96 and the
 * record says 61. Every depth it is checked against comes from `depthBands` in
 * the app, which restates those same boundaries twice, as whole inches in one
 * table and as figures a gardener can judge by eye in the other, so the same
 * twelve inches is 30.48 in one table and 30 in the other, and the same
 * twenty-four inches is 60.96 in one and 60 in the other.
 *
 * The gap is therefore the widest of those roundings, which is the metric
 * table's sixty against the record's 61 and is one centimetre. Below it the two
 * numbers are one decision point written twice; above it the bed really is the
 * shallower thing. It was half a centimetre while twelve inches was the deepest
 * boundary either table carried, and a metric gardener describing a sixty
 * centimetre bed was refused the two crops that want twenty-four inches while an
 * imperial gardener describing the same bed was not.
 *
 * Across the whole curated catalogue and every figure the band tables can plan
 * with, widening it from half a centimetre to one changes exactly that one
 * comparison and no other; `apps/app/src/onboarding/depth.test.ts` holds that.
 */
export const DEPTH_ROUNDING_CM = 1;

/**
 * Whether soil this deep answers what the crop asked for.
 *
 * Equal passes, and always has: a crop that wants 30 cm and a bed that is 30 cm
 * is the bed that crop asked for. A bed short of the minimum by less than the
 * rounding passes too, because that shortfall is an artefact of how the two
 * figures were written down rather than anything about the bed.
 *
 * @param minimumCm - The crop's `container_depth_min_cm`, or undefined where the
 *   record states none, which is the record declining to gate on depth at all.
 * @param depthCm - The container's usable rooting depth.
 * @returns True where the crop can be grown in soil that deep.
 */
export function depthSuffices(minimumCm: number | undefined, depthCm: number): boolean {
  return minimumCm === undefined || depthCm >= minimumCm - DEPTH_ROUNDING_CM;
}

/**
 * The conditions a container is judged on, in the order they are stated.
 *
 * The first three are the design system's own headings on the container spec
 * card, which draws `Material`, `Fill` and `Spacing` for one crop; `room` is the
 * spacing figure asked of a particular container rather than of the crop, so it
 * stands beside them rather than replacing one. The order is the order a
 * gardener would notice a refusal in: the wrong thing altogether, then the right
 * thing too shallow, then the right thing already full, then what is in it.
 */
export const CAPACITY_CONDITIONS = ['material', 'depth', 'room', 'fill'] as const;

/** One of the four things a container is judged on. */
export type CapacityCondition = (typeof CAPACITY_CONDITIONS)[number];

/**
 * The two facts a room figure can be counted from, and there is no third.
 *
 * The captain asked on 11 September 2026 that the gardener "know how many they
 * can plant based on the container restrictions and the plant guide", which
 * reads as two figures with the smaller of them binding. There are not two
 * figures. `roomFor` is one division, and which two things it divides is what
 * this names.
 *
 * `the_ground_at_its_spacing` is a container that states an area, which is a
 * bed: its measured ground over the square one plant of this crop stands in.
 * Both halves are in it, because the ground is the container's restriction and
 * the square is the crop's own guide, so the one figure already carries both and
 * a second reading of either would be a second opinion rather than a second
 * bound.
 *
 * `one_for_each_container` is a container that states no area, which is a pot or
 * a grow bag: neither is a box a volume divides out of, so the crop's spacing has
 * nothing to divide into and the answer is the container's own `quantity`.
 *
 * There is deliberately no third basis reading
 * `suitability.container_volume_min_l` as an occupancy. That figure is the
 * smallest container a crop grows in rather than the room one plant takes, and
 * reading it as the latter would put a hundred lettuces in one raised bed;
 * `plantCountFor`'s own note says so and this is that rule said again where a
 * second figure would otherwise be reached for.
 */
export const CAPACITY_BASES = ['the_ground_at_its_spacing', 'one_for_each_container'] as const;

/** Which fact a room figure was counted from. */
export type CapacityBasis = (typeof CAPACITY_BASES)[number];

/**
 * What one condition answered.
 *
 * Three answers rather than two, because a curated record that publishes no
 * figure and a gardener who has not said are both real and neither is a failure.
 * A condition the product cannot answer never refuses a crop and is never drawn
 * as met, which is the same rule the container spec card already keeps: a figure
 * no record publishes is stated as not known for the crop.
 */
export type ConditionVerdict = 'met' | 'unmet' | 'not_known';

/** Everything one capacity is derived from. */
export interface CapacityInput {
  /** The container the crop would stand in. */
  readonly container: Container;
  /**
   * The curated record of the crop, or undefined where the catalogue in hand
   * has none.
   *
   * Undefined is a real answer rather than a caller's mistake: the app's own
   * catalogue is generated from `data/crops` and a garden can name a slug it no
   * longer holds. A crop with no record answers nothing, so every condition it
   * would have decided is not known and none of them refuses it.
   */
  readonly crop: CropRecord | undefined;
  /**
   * How many crops share this container, this one included.
   *
   * One where the crop has the container to itself, which is also what a caller
   * that cannot answer should pass rather than nought: the share is a divisor
   * and the crop being counted is always one of the shares.
   */
  readonly sharing: number;
}

/** What one container can hold of one crop. */
export interface Capacity {
  /**
   * How much room the container has for this crop, counted in plants.
   *
   * The ground it offers over the square one plant stands in, shared between the
   * crops in it and rounded down. It is the room rather than a permission, so it
   * is answered for a container the crop cannot go in at all as readily as for
   * one it can: a bed too shallow for a carrot is still a bed of that area, and
   * saying so is what lets a surface name the one thing that is wrong. Read
   * `holdsTheCrop` beside it, and state the figure only where that is true.
   *
   * Nought is a real answer and means the container is full, or is shared more
   * ways than it has room for. Nothing here floors it at one; `plantCountFor` is
   * what states how many plants a planting is created with, and it says why it
   * has a floor.
   */
  readonly count: number;
  /**
   * Which fact that count was counted from.
   *
   * A bare number says how many and never why, so a gardener who reads three
   * cannot tell a bed that has ground for three from three grow bags holding one
   * each, and the second of those is the answer that moves when they describe
   * another bag. The surface states the basis beside the figure rather than
   * deriving it again, so what a screen says decided the number is what really
   * did; see `CAPACITY_BASES` for why there are two of these and not two figures.
   */
  readonly basis: CapacityBasis;
  /**
   * Whether the crop can stand in this container at all.
   *
   * False only where a hard gate is `unmet`, which is the material and the
   * depth. A gardener may still plant it: this is the product's judgement rather
   * than a refusal, and every surface that draws it carries the control that
   * says yes anyway.
   */
  readonly holdsTheCrop: boolean;
  /** Every condition, answered. */
  readonly conditions: Readonly<Record<CapacityCondition, ConditionVerdict>>;
}

/** An empty container, which is what a count with no room left reads. */
const NO_PLANTS = 0;

/** Whether an answer refuses the crop, which only an `unmet` hard gate does. */
function refuses(verdict: ConditionVerdict): boolean {
  return verdict === 'unmet';
}

/** Whether the crop's record names this kind of container at all. */
function materialVerdict(crop: CropRecord | undefined, facts: ContainerFacts): ConditionVerdict {
  if (crop === undefined) return 'not_known';
  return crop.suitability.container_kinds.includes(facts.kind) ? 'met' : 'unmet';
}

/** Whether the container holds the rooting depth the record asked for. */
function depthVerdict(crop: CropRecord | undefined, facts: ContainerFacts): ConditionVerdict {
  const minimumCm = crop?.suitability.container_depth_min_cm;
  if (minimumCm === undefined) return 'not_known';
  return depthSuffices(minimumCm, facts.depthCm) ? 'met' : 'unmet';
}

/** Whether what is in the container is something this crop grows in. */
function fillVerdict(crop: CropRecord | undefined, facts: ContainerFacts): ConditionVerdict {
  const held = facts.growingMedium;
  if (crop === undefined || held === undefined) return 'not_known';
  return mediaForContainer(facts.kind, crop.medium.media).includes(held) ? 'met' : 'unmet';
}

/** Whether the count leaves room for a plant. */
function roomVerdict(count: number): ConditionVerdict {
  return count > NO_PLANTS ? 'met' : 'unmet';
}

/** The crop's own standing spacing, or nought where it publishes none. */
function spacingCmOf(crop: CropRecord | undefined): number {
  return crop?.sowing.spacing_in_row_cm?.max ?? 0;
}

/**
 * The square of ground one plant of this crop stands in, or null where the
 * record publishes no spacing to read one from.
 *
 * `sowing.spacing_in_row_cm` at its `max` end, which is not a choice made here:
 * `.max` is already the one spacing figure this product ever states to a
 * gardener, on all three cards that state one. A count derived from any other
 * end of that range would be the product handing out seed for a density it then
 * tells the gardener not to sow at. A plant standing that far from its neighbour
 * occupies a square of that side, in whichever direction the next plant is.
 *
 * @param crop - The curated record, or undefined.
 * @returns The footprint in square centimetres, or null.
 */
function footprintCm2(crop: CropRecord | undefined): number | null {
  const spacingCm = spacingCmOf(crop);
  return spacingCm > 0 ? spacingCm * spacingCm : null;
}

/**
 * How much room the container has, and which fact that was read off.
 *
 * The pair travels together because it is one reading: which arm of `roomFor`
 * answered is what the basis names, so working it out again from the container
 * would be a second derivation free to disagree with the figure beside it.
 */
interface Room {
  /** The count, which may be nought. */
  readonly count: number;
  /** The fact it was counted from. */
  readonly basis: CapacityBasis;
}

/**
 * How many plants of this crop the container has ground for.
 *
 * The container's own ground is `bedGrowingAreaCm2`, which divides the volume
 * onboarding wrote for a bed by the depth it wrote it from. That is exact rather
 * than approximate: the volume *is* the length by the width by the depth, so the
 * division gives back the length by the width and nothing has been guessed at.
 *
 * Where either figure is missing the answer falls back to the container's own
 * `quantity`, which is what the container *is* rather than something invented: a
 * pot is round and tapered and a bag slumps, so neither states an area, and
 * three grow bags hold three tomatoes. Sharing divides that too, so one pot
 * between three crops has ground for none of them.
 *
 * @param container - The container.
 * @param crop - The curated record, or undefined.
 * @param shares - How many crops the container is divided between, at least one.
 * @returns The count, which may be nought, and the fact it was counted from.
 */
function roomFor(container: Container, crop: CropRecord | undefined, shares: number): Room {
  const footprint = footprintCm2(crop);
  const areaCm2 = bedGrowingAreaCm2(container);
  if (footprint === null || areaCm2 === null) {
    return { count: Math.floor(container.quantity / shares), basis: 'one_for_each_container' };
  }
  return { count: Math.floor(areaCm2 / shares / footprint), basis: 'the_ground_at_its_spacing' };
}

/** The two hard gates, answered for one crop in one container. */
interface Gates {
  readonly material: ConditionVerdict;
  readonly depth: ConditionVerdict;
}

/**
 * Both hard gates, which are the conditions a container cannot hold the crop at
 * all without.
 *
 * @param crop - The curated record, or undefined.
 * @param facts - The container's kind and depth.
 * @returns Each gate's answer.
 */
function gatesFor(crop: CropRecord | undefined, facts: ContainerFacts): Gates {
  return { material: materialVerdict(crop, facts), depth: depthVerdict(crop, facts) };
}

/** Whether neither hard gate refuses the crop. */
function gatesPass(gates: Gates): boolean {
  return !refuses(gates.material) && !refuses(gates.depth);
}

/**
 * Whether this container could hold this crop, on both hard gates at once.
 *
 * The judgement the crop shortlist's own refusal, the flow that adds a plant and
 * the card that moves one all read, so no surface can hold a second opinion
 * about whether a bed is deep enough.
 *
 * @param crop - The curated record.
 * @param container - The container's kind and depth.
 * @returns True where the crop could stand in it.
 */
export function containerSuitsCrop(crop: CropRecord, container: ContainerFacts): boolean {
  return gatesPass(gatesFor(crop, container));
}

/**
 * What this container can hold of this crop.
 *
 * @param input - The container, the crop and how many crops share the container.
 * @returns The count, whether the crop fits at all, and every condition.
 */
export function capacityFor(input: CapacityInput): Capacity {
  const { container, crop, sharing } = input;
  const facts = containerFactsOf(container);
  const gates = gatesFor(crop, facts);
  const shares = Math.max(1, Math.trunc(sharing));
  const room = roomFor(container, crop, shares);
  return {
    count: room.count,
    basis: room.basis,
    holdsTheCrop: gatesPass(gates),
    conditions: {
      material: gates.material,
      depth: gates.depth,
      room: roomVerdict(room.count),
      fill: fillVerdict(crop, facts),
    },
  };
}
