import type { CalendarDay, GardenSpace, HeldNote, Task, UnitPreferences } from '@trellis/domain';

import { containerRowFor } from './containers';
import type { Garden } from './garden';
import { groupNamed, plantGroups } from './group';
import { containerStoodIn } from './naming';
import { waitingToSow, type WaitingToSow } from './sowing-opens';

export interface PlantContainer {
  readonly containerId: string;
  readonly label: string;
  readonly caption: string;
}

export interface PlantDetail {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly spaceName: string;
  readonly cropName: string;
  readonly label: string;
  readonly container: PlantContainer | null;
  readonly count: number;
  readonly tasks: readonly Task[];
  readonly waiting: WaitingToSow | null;
}

function containerOf(
  space: GardenSpace,
  containerId: string,
  units: UnitPreferences,
): PlantContainer | null {
  const label = containerStoodIn(space, containerId);
  const row = containerRowFor(space, containerId, units);
  if (label === null || row === null) return null;
  return { containerId, label, caption: row.caption };
}

function tasksOn(tasks: readonly Task[], plantingId: string): readonly Task[] {
  return tasks.filter((task) => task.planting_id === plantingId);
}

export function plantDetail(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  tasks: readonly Task[],
  context: {
    readonly shown: CalendarDay;
    readonly held: readonly HeldNote[];
    readonly units: UnitPreferences;
  },
): PlantDetail | null {
  const groups = plantGroups(space, garden.crops, garden.climate, context.shown);
  const group = groupNamed(groups, plantingId);
  if (group === null) return null;
  return {
    spaceId: space.id,
    plantingId,
    spaceName: space.name,
    cropName: group.cropName,
    label: group.label,
    container: containerOf(space, group.containerId, context.units),
    count: group.count,
    tasks: tasksOn(tasks, plantingId),
    waiting: waitingToSow(space, garden.crops, context.held, plantingId),
  };
}
