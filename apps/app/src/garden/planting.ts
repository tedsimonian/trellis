import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, LeafTone, PlantArchetype, Planting } from '@trellis/domain';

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
