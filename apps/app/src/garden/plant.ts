import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  GardenSpace,
  HeldNote,
  Planting,
  PlantingStatus,
  StageKey,
  Task,
  UnitPreferences,
} from '@trellis/domain';

import { batchLine } from '../day/batch';
import { stagesAhead, stagesToPick } from '../store/corrected';
import { containerRowFor } from './containers';
import { stageWords } from './copy';
import type { Garden } from './garden';
import { groupNamed, plantGroups } from './group';
import { containerStoodIn } from './naming';
import { plantActionsFor, type PlantAction } from './plant-actions';
import { waitingToSow, type WaitingToSow } from './sowing-opens';

export interface PlantContainer {
  readonly containerId: string;
  readonly label: string;
  readonly caption: string;
}

export interface StageChoice {
  readonly stageKey: StageKey;
  readonly label: string;
}

export interface ComingUp {
  readonly headline: string;
  readonly on: CalendarDay;
}

interface PlantTask {
  readonly task: Task;
  readonly batch: string | null;
}

export interface PlantDetail {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly spaceName: string;
  readonly cropName: string;
  readonly label: string;
  readonly container: PlantContainer | null;
  readonly count: number;
  readonly status: PlantingStatus;
  readonly endedOn: CalendarDay | null;
  readonly actions: readonly PlantAction[];
  readonly stages: readonly StageChoice[];
  readonly comingUp: readonly ComingUp[];
  readonly tasks: readonly PlantTask[];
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

function tasksOn(tasks: readonly Task[], plantingId: string, garden: Garden): readonly PlantTask[] {
  return tasks
    .filter((task) => task.planting_id === plantingId)
    .map((task) => ({ task, batch: batchLine(task, garden) }));
}

function labelled(stages: readonly StageKey[]): readonly StageChoice[] {
  return stages.flatMap((stageKey) => {
    const label = stageWords(stageKey);
    return label === null ? [] : [{ stageKey, label }];
  });
}

export function stageChoicesFor(
  crop: CropRecord,
  planting: Planting,
  shown: CalendarDay,
): readonly StageChoice[] {
  return labelled(stagesAhead(crop, planting, shown));
}

function stagesOf(garden: Garden, planting: Planting, shown: CalendarDay): readonly StageChoice[] {
  const crop = garden.crops.get(planting.crop_slug);
  return crop === undefined ? [] : labelled(stagesToPick(crop, planting, shown));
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
    readonly comingUp: readonly ComingUp[];
  },
): PlantDetail | null {
  const groups = plantGroups(space, garden.crops, garden.climate, context.shown);
  const group = groupNamed(groups, plantingId);
  const planting = space.plantings.find((held) => held.id === plantingId);
  if (group === null || planting === undefined) return null;
  const stages = stagesOf(garden, planting, context.shown);
  return {
    spaceId: space.id,
    plantingId,
    spaceName: space.name,
    cropName: group.cropName,
    label: group.label,
    container: containerOf(space, group.containerId, context.units),
    count: group.count,
    status: planting.status,
    endedOn: planting.ended_said_on ?? null,
    actions: plantActionsFor(planting.status, stages.length),
    stages,
    comingUp: context.comingUp,
    tasks: tasksOn(tasks, plantingId, garden),
    waiting: waitingToSow(space, garden.crops, context.held, plantingId),
  };
}
