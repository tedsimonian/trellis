import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, LeafTone, PlantArchetype, Planting } from '@trellis/domain';

import { drawnStateOf, isFullGrown, isInTheGround, type DrawnState } from './stage';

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
  readonly state: DrawnState;
  /** True where the glyph is drawn past its cell, which is what closes a canopy. */
  readonly fullGrown: boolean;
}

/**
 * One planting as the plants it stands for.
 *
 * A planting the gardener has chosen and not yet put in is here too, as a site
 * rather than as a plant: it is a real fact about the garden and the drawing
 * says so. Empty only where the crop has no curated record, which cannot happen
 * for a seeded garden because the generator refuses to write one, and is
 * answered here rather than by an assertion because a missing record is not a
 * reason to fail to draw the rest of a bed.
 *
 * @param planting - The planting.
 * @param crop - The curated record behind it, or undefined.
 * @returns One entry per plant.
 */
function plantsOf(planting: Planting, crop: CropRecord | undefined): readonly GlyphPlant[] {
  if (crop === undefined) return [];
  const state = drawnStateOf(planting);
  const plant: GlyphPlant = {
    plantingId: planting.id,
    cropName: crop.common_name,
    archetype: crop.appearance.archetype,
    leaf: crop.appearance.leaf,
    cropPart: crop.appearance.crop_part,
    state,
    fullGrown: isFullGrown(state),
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

/** How many plants a space holds, split by whether they are really there. */
export interface PlantTally {
  /** Plants in the ground, at whatever stage. */
  readonly planted: number;
  /** Spots the gardener has chosen a crop for and not yet filled. */
  readonly planned: number;
}

/**
 * How many plants a space has, and how many of them are still to go in.
 *
 * Both halves in one answer, because every count the tab states about a space
 * needs both and two functions would let two surfaces disagree.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns The two counts.
 */
export function plantTally(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): PlantTally {
  let planted = 0;
  let planned = 0;
  for (const plants of plantsByContainer(space, crops).values()) {
    for (const plant of plants) {
      if (isInTheGround(plant.state)) planted += 1;
      else planned += 1;
    }
  }
  return { planted, planned };
}
