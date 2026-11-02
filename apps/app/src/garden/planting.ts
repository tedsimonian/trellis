import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace } from '@trellis/domain';

import { drawnStateOf, isInTheGround } from './stage/growth-stage';

export interface PlantTally {
  readonly planted: number;
  readonly planned: number;
}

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
