import { JOB_SUBJECT_BY_FAMILY, type GardenSpace, type Planting, type Task } from '@trellis/domain';
import { familyOf } from '@trellis/task-engine';

import { batchOrdinals } from '../garden/batches';
import { batchRowLabel } from '../garden/copy';
import type { Season } from '../model/season';

interface Held {
  readonly space: GardenSpace;
  readonly planting: Planting;
}

interface Planted {
  readonly spaces: readonly GardenSpace[];
  readonly crops: Season['crops'];
}

function plantingHeld(season: Planted, plantingId: string): Held | null {
  for (const space of season.spaces) {
    const planting = space.plantings.find((held) => held.id === plantingId);
    if (planting !== undefined) return { space, planting };
  }
  return null;
}

function labelOf(held: Held, crops: Season['crops']): string | null {
  const ordinal = batchOrdinals(held.space).get(held.planting.id);
  const crop = crops.get(held.planting.crop_slug);
  if (ordinal === undefined || crop === undefined) return null;
  return batchRowLabel(crop.common_name, held.planting.started_on, ordinal);
}

function namesOneSowing(task: Task): boolean {
  const family = familyOf(task.template_id);
  return family !== 'acquire' && JOB_SUBJECT_BY_FAMILY[family] === 'the_planting';
}

export function batchLine(task: Task, season: Planted): string | null {
  if (task.planting_id === null || !namesOneSowing(task)) return null;
  const held = plantingHeld(season, task.planting_id);
  return held === null ? null : labelOf(held, season.crops);
}
