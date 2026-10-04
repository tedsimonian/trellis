import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, Planting, Task } from '@trellis/domain';
import { jobMovesThePlant } from '@trellis/task-engine';

import type { Season } from '../model/season';

export interface MoveSubject {
  readonly space: GardenSpace;
  readonly planting: Planting;
  readonly crop: CropRecord;
  readonly plantName: string;
}

export function moveOfferedBy(task: Task | null, season: Season | null): MoveSubject | null {
  if (task === null || season === null) return null;
  if (!jobMovesThePlant(task.template_id)) return null;
  return plantSubjectOf(task, season);
}

export function plantSubjectOf(task: Task, season: Season): MoveSubject | null {
  for (const space of season.spaces) {
    const planting = space.plantings.find((one) => one.id === task.planting_id);
    if (planting === undefined) continue;
    const crop = season.crops.get(planting.crop_slug);
    if (crop === undefined) return null;
    return { space, planting, crop, plantName: crop.common_name.toLowerCase() };
  }
  return null;
}
