import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Task } from '@trellis/domain';
import {
  familyOf,
  harvestTakesTheWholePlant,
  plantingIdsWateredBy,
  templateIdOf,
} from '@trellis/task-engine';

import type { Season } from '../model/season';

export function offersTheLastOfIt(task: Task | null, season: Season | null): boolean {
  const crop = task === null || season === null ? null : harvestedCrop(task, season);
  return crop !== null && !harvestTakesTheWholePlant(crop);
}

function harvestedCrop(task: Task, season: Season): CropRecord | null {
  return isOneCropsHarvest(task) ? cropBehind(task, season) : null;
}

function isOneCropsHarvest(task: Task): boolean {
  return familyOf(templateIdOf(task)) === 'harvest' && plantingIdsWateredBy(task).length === 1;
}

function cropBehind(task: Task, season: Season): CropRecord | null {
  const planting = season.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.id === task.planting_id);
  return (planting === undefined ? undefined : season.crops.get(planting.crop_slug)) ?? null;
}
