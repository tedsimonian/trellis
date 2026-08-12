import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, LeafTone, PlantArchetype, Planting } from '@trellis/domain';

import { FORM_BY_KIND, type ContainerForm } from './container-form';
import { plantChip } from './copy';
import { growthStageOf, isFullGrown, type GrowthStage } from './stage';

/**
 * The plants in a garden, as the drawing needs them.
 *
 * A container does not draw plantings, it draws plants: a planting carries a
 * count, and four basil in one row of the data are four plants standing in the
 * bed. That distinction is what lets one component be a portrait in April and a
 * map in July, so it is made here, once, rather than inside the scene.
 *
 * Which shape each one is drawn as comes from the crop record and nowhere else,
 * and so do the two colours it is drawn in. The design system draws nine
 * silhouettes rather than one per crop, so two crops on the same shape are the
 * same drawing and colour is the only thing that tells them apart. That is why
 * all three fields travel together from here.
 */

/** One plant, ready to be placed and drawn. */
export interface GlyphPlant {
  /** The planting it belongs to, which is what a tap on it opens. */
  readonly plantingId: string;
  /** The crop's own name, as a gardener would say it. */
  readonly cropName: string;
  readonly archetype: PlantArchetype;
  /** The step of the earth palette's leaf ramp this crop's foliage sits on. */
  readonly leaf: LeafTone;
  /** The colour of the part that is harvested, as the record's own hex. */
  readonly cropPart: string;
  readonly stage: GrowthStage;
  /** True where the glyph is drawn past its cell, which is what closes a canopy. */
  readonly fullGrown: boolean;
}

/**
 * One planting as the plants it stands for.
 *
 * Empty where there is nothing to draw, which is a planting the gardener has
 * chosen and not yet started, or a crop with no curated record. The second
 * cannot happen for a seeded garden, because the generator refuses to write one,
 * and it is answered here anyway rather than by an assertion, because a missing
 * record is not a reason to fail to draw the rest of a bed.
 *
 * @param planting - The planting.
 * @param crop - The curated record behind it, or undefined.
 * @returns One entry per plant.
 */
function plantsOf(planting: Planting, crop: CropRecord | undefined): readonly GlyphPlant[] {
  const stage = growthStageOf(planting);
  if (stage === null || crop === undefined) return [];
  const plant: GlyphPlant = {
    plantingId: planting.id,
    cropName: crop.common_name,
    archetype: crop.appearance.archetype,
    leaf: crop.appearance.leaf,
    cropPart: crop.appearance.crop_part,
    stage,
    fullGrown: isFullGrown(stage),
  };
  return Array.from({ length: planting.quantity }, () => plant);
}

/**
 * Every plant in a space, grouped by the container it stands in.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns One list per container identifier.
 */
export function plantsByContainer(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
): ReadonlyMap<string, readonly GlyphPlant[]> {
  const byContainer = new Map<string, GlyphPlant[]>();
  for (const planting of space.plantings) {
    const plants = plantsOf(planting, crops.get(planting.crop_slug));
    if (plants.length === 0) continue;
    const held = byContainer.get(planting.container_id) ?? [];
    held.push(...plants);
    byContainer.set(planting.container_id, held);
  }
  return byContainer;
}

/**
 * How many chips a space carries under its picture.
 *
 * At most two, and one ring. A garden that annotates every container is a to-do
 * list wearing a picture, which is the failure the drawn garden exists to avoid.
 * The rest of what is in the space is in the picture, where it can be seen.
 */
const CHIPS_UNDER_THE_PICTURE = 2;

/** One thing the space says about itself under the drawing. */
export interface PlantChip {
  readonly key: string;
  readonly label: string;
  /** True while nothing of it is above ground, which the chip draws differently. */
  readonly sown: boolean;
  /** What it is standing in, which is the glyph the chip carries. */
  readonly form: ContainerForm;
}

/** What is growing here, gathered before it is written into chips. */
interface CropTotal {
  count: number;
  /** True only while every plant of this crop is still seed in the ground. */
  sown: boolean;
  /** Taken from the container the gardener first planted it in. */
  form: ContainerForm;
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
 * What is growing in a space, by crop.
 *
 * By crop and not by planting, because two successions of radish are two rows in
 * the data and one answer to the question "what is growing here". A chip per
 * planting would say "40 radish · 40 radish", which reads as a fault rather than
 * as a fact. What separates the two sowings is how far along they are, and the
 * drawing already shows that.
 */
function totalsByCrop(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
): ReadonlyMap<string, CropTotal> {
  const forms = formsByContainer(space);
  const totals = new Map<string, CropTotal>();
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    const stage = growthStageOf(planting);
    if (crop === undefined || stage === null) continue;
    const sown = stage === 'sown';
    const held = totals.get(crop.common_name);
    if (held === undefined) {
      const form = forms.get(planting.container_id) ?? 'bed';
      totals.set(crop.common_name, { count: planting.quantity, sown, form });
    } else {
      held.count += planting.quantity;
      held.sown = held.sown && sown;
    }
  }
  return totals;
}

/**
 * What the space says about itself under the picture.
 *
 * One chip per crop, in the order the gardener first planted it, capped. A crop
 * with nothing above ground yet says it is sown rather than stating a count,
 * because a count of seed in the ground is a claim about germination that nobody
 * can make yet.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns The chips, in order.
 */
export function plantChips(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
): readonly PlantChip[] {
  return [...totalsByCrop(space, crops)].slice(0, CHIPS_UNDER_THE_PICTURE).map(([name, total]) => ({
    key: name,
    label: plantChip(name, total.count, total.sown),
    sown: total.sown,
    form: total.form,
  }));
}

/**
 * How many plants a space has in the ground.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns The count.
 */
export function plantCount(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): number {
  let total = 0;
  for (const plants of plantsByContainer(space, crops).values()) total += plants.length;
  return total;
}
