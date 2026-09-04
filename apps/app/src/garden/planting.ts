import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace } from '@trellis/domain';

import { drawnStateOf, isInTheGround } from './stage';

/**
 * How many plants a space holds, which is not how many plantings it holds.
 *
 * A planting carries a count, and four basil in one row of the data are four
 * plants standing in the bed. That distinction is the whole of what this module
 * is for, and it is made here once rather than at each surface that states a
 * count.
 *
 * There was a second half until 3 September 2026, which laid every planting out
 * as the plants it stands for so a scene could place them: `plantsByContainer`,
 * `GlyphPlant` with its two curated colours and its share along the crop's own
 * spine, and the deal that let a bed of nine sowings spend a capped picture's
 * twelve places on more than the first row. Every one of those was an answer
 * about a drawing this tab no longer makes, and a count needs none of them, so
 * they went with the scene along with `growthShareOf` and `isFullGrown` in
 * `stage.ts`. See `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 */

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
 * A planting whose crop nothing has curated counts for nothing rather than
 * failing the bed, which is the reading this answer has always given: the tab
 * cannot name such a crop, so counting it would state a plant the gardener
 * could not then be told anything about. It cannot happen on a seeded garden,
 * because the generator refuses to write one.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns The two counts.
 */
export function plantTally(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): PlantTally {
  let planted = 0;
  let planned = 0;
  for (const planting of space.plantings) {
    if (!crops.has(planting.crop_slug)) continue;
    if (isInTheGround(drawnStateOf(planting))) planted += planting.quantity;
    else planned += planting.quantity;
  }
  return { planted, planned };
}
