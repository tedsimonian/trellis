import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Task } from '@trellis/domain';
import { harvestTakesTheWholePlant } from '@trellis/task-engine';

import { familyOrNone } from './catalogue';
import type { Season } from './season';

export function offersTheLastOfIt(task: Task | null, season: Season | null): boolean {
  if (task === null || season === null) return false;
  if (familyOrNone(task.template_id) !== 'harvest') return false;
  const crop = cropBehind(task, season);
  return crop !== null && !harvestTakesTheWholePlant(crop);
}

function cropBehind(task: Task, season: Season): CropRecord | null {
  const planting = season.spaces
    .flatMap((space) => space.plantings)
    .find((one) => one.id === task.planting_id);
  return (planting === undefined ? undefined : season.crops.get(planting.crop_slug)) ?? null;
}
