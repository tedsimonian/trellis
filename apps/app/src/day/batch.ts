import type { GardenSpace, Planting, Task, TaskFamily } from '@trellis/domain';
import {
  familyOf,
  HARVEST_ROUND_TEMPLATE,
  templateIdOf,
  type TemplateId,
} from '@trellis/task-engine';

import { batchOrdinals } from '../model/batches';
import { batchRowLabel } from './copy';
import type { Season } from '../model/season';

interface PlantingInSpace {
  readonly space: GardenSpace;
  readonly planting: Planting;
}

interface Planted {
  readonly spaces: readonly GardenSpace[];
  readonly crops: Season['crops'];
}

function findPlanting(season: Planted, plantingId: string): PlantingInSpace | null {
  for (const space of season.spaces) {
    const planting = space.plantings.find((one) => one.id === plantingId);
    if (planting !== undefined) return { space, planting };
  }
  return null;
}

function labelOf(found: PlantingInSpace, crops: Season['crops']): string | null {
  const ordinal = batchOrdinals(found.space).get(found.planting.id);
  const crop = crops.get(found.planting.crop_slug);
  if (ordinal === undefined || crop === undefined) return null;
  return batchRowLabel(crop.common_name, found.planting.started_on, ordinal);
}

const ONE_SOWING_FAMILIES: ReadonlySet<TaskFamily> = new Set<TaskFamily>([
  'sow.direct',
  'sow.indoor',
  'transplant',
  'graft',
  'pot_on',
  'thin',
  'support',
  'prune.pinch',
  'pollinate',
  'harvest',
  'observe.confirm',
  'end_of_life',
]);

const GROUP_TEMPLATES: ReadonlySet<string> = new Set<TemplateId>([
  HARVEST_ROUND_TEMPLATE,
  'observe.confirm.missed_job',
]);

function namesOneSowing(task: Task): boolean {
  if (GROUP_TEMPLATES.has(task.template_id)) return false;
  return ONE_SOWING_FAMILIES.has(familyOf(templateIdOf(task)));
}

export function batchLine(task: Task, season: Planted): string | null {
  if (task.planting_id === null || !namesOneSowing(task)) return null;
  const found = findPlanting(season, task.planting_id);
  return found === null ? null : labelOf(found, season.crops);
}
