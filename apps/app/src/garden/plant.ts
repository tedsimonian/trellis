import type { CropRecord } from '@trellis/crop-schema/pure';
import { depthSuffices, standingOn } from '@trellis/task-engine';
import {
  hasEnded,
  type CalendarDay,
  type GardenSpace,
  type HeldNote,
  type Planting,
  type PlantingStatus,
  type StageKey,
  type Task,
  type UnitPreferences,
} from '@trellis/domain';

import { batchLine } from '../day/batch';
import { endsThePlanting } from '../day/finished';
import { stagesAhead, stagesToPick } from '../store/corrected';
import { addAgainOf, wasAlreadyGrowing, type AddAgain } from './already-growing';
import { containerRowFor } from './containers/container-model';
import { tooShallowLine } from './shortlist/conditions';
import { lengthIn } from './containers/length-in';
import { plantStatusLine, plantSubtitle, stageName } from './copy';
import type { Garden } from './garden';
import { groupNamed, plantGroups } from './group';
import { containerStoodIn } from './naming';
import { plantActionsFor, type PlantAction } from './plant-actions';
import { waitingToSow, type WaitingToSow } from './timeline/sowing-opens';
import type { DoneJob } from '../model/planting-jobs';
import { plantTimeline, type StageSetting, type Timeline } from './timeline/plant-timeline';

export interface PlantContainer {
  readonly containerId: string;
  readonly label: string;
  readonly caption: string;
}

export interface StageChoice {
  readonly stageKey: StageKey;
  readonly label: string;
  readonly helper: string | null;
  readonly current: boolean;
}

export interface ComingUp {
  readonly headline: string;
  readonly on: CalendarDay;
  readonly assumed: boolean;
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
  readonly title: string;
  readonly subtitle: string;
  readonly container: PlantContainer | null;
  readonly tooShallow: string | null;
  readonly count: number;
  readonly status: PlantingStatus;
  readonly endedOn: CalendarDay | null;
  readonly actions: readonly PlantAction[];
  readonly addAgain: AddAgain | null;
  readonly stages: readonly StageChoice[];
  readonly comingUp: readonly ComingUp[];
  readonly tooLateNotice: string | null;
  readonly tasks: readonly PlantTask[];
  readonly waiting: WaitingToSow | null;
  readonly timeline: Timeline;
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

function tooShallowFor(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord | undefined,
  units: UnitPreferences,
): string | null {
  const needsCm = crop?.suitability.container_depth_min_cm;
  const hasCm = space.containers.find((one) => one.id === planting.container_id)?.depth_cm;
  if (needsCm === undefined || hasCm === undefined || depthSuffices(needsCm, hasCm)) return null;
  return tooShallowLine(lengthIn(needsCm, units), lengthIn(hasCm, units));
}

function tasksOn(tasks: readonly Task[], plantingId: string, garden: Garden): readonly PlantTask[] {
  return tasks
    .filter((task) => task.planting_id === plantingId && !endsThePlanting(task))
    .map((task) => ({ task, batch: batchLine(task, garden) }));
}

function dueTooLateNotice(tasks: readonly Task[], plantingId: string): string | null {
  const notice = tasks.find((task) => task.planting_id === plantingId && endsThePlanting(task));
  return notice?.headline ?? null;
}

function labelled(stages: readonly StageKey[], standing: StageKey | null): readonly StageChoice[] {
  return stages.flatMap((stageKey) => {
    const name = stageName(stageKey);
    return name === null
      ? []
      : [{ stageKey, label: name.label, helper: name.helper, current: stageKey === standing }];
  });
}

export function stageChoicesFor(
  crop: CropRecord,
  planting: Planting,
  shown: CalendarDay,
): readonly StageChoice[] {
  return labelled(stagesAhead(crop, planting, shown), null);
}

function stagesOf(garden: Garden, planting: Planting, shown: CalendarDay): readonly StageChoice[] {
  const crop = garden.crops.get(planting.crop_slug);
  if (crop === undefined || stagesToPick(crop, planting, shown).length === 0) return [];
  return labelled(
    crop.stages.map((stage) => stage.stage_key),
    standingOn(crop, planting, shown).stageKey,
  );
}

function timelineOf(
  planting: Planting,
  crop: CropRecord | undefined,
  context: {
    readonly shown: CalendarDay;
    readonly done: readonly DoneJob[];
    readonly readyAbout: CalendarDay | null;
  },
): Timeline {
  return plantTimeline({
    ...startOf(planting),
    done: context.done,
    spine: crop === undefined ? [] : crop.stages.map((stage) => stage.stage_key),
    standing: crop === undefined ? null : standingOn(crop, planting, context.shown).stageKey,
    setting: stageSetBy(planting),
    stagesAhead: crop === undefined ? [] : stagesAhead(crop, planting, context.shown),
    readyAbout: context.readyAbout,
    ended: hasEnded(planting.status),
  });
}

function startOf(planting: Planting): {
  readonly source: Planting['source'];
  readonly alreadyGrowing: boolean;
  readonly startedOn: CalendarDay | null;
} {
  return {
    source: planting.source,
    alreadyGrowing: wasAlreadyGrowing(planting),
    startedOn: planting.started_on ?? null,
  };
}

function stageSetBy(planting: Planting): StageSetting | null {
  if (planting.status === 'planned') return null;
  return { stage: planting.current_stage_key, on: planting.stage_entered_on };
}

const BRING_BACK = 'bring-back' satisfies PlantAction;
const ADD_AGAIN = 'add-again' satisfies PlantAction;

function actionsOf(
  planting: Planting,
  stages: readonly { readonly current: boolean }[],
  shown: CalendarDay,
  canAddAgain: boolean,
): readonly PlantAction[] {
  const actions = plantActionsFor(planting.status, stages.filter((stage) => !stage.current).length);
  if (!hasEnded(planting.status)) return actions;
  if (planting.ended_said_on === shown) return [BRING_BACK, ...actions];
  return canAddAgain ? [ADD_AGAIN, ...actions] : actions;
}

function addAgainFor(
  planting: Planting,
  {
    crop,
    container,
  }: { readonly crop: CropRecord | undefined; readonly container: PlantContainer | null },
): AddAgain | null {
  if (crop === undefined || container === null || !hasEnded(planting.status)) return null;
  return addAgainOf(crop, planting);
}

function endedChoicesOf(
  planting: Planting,
  stages: readonly { readonly current: boolean }[],
  shown: CalendarDay,
  where: { readonly crop: CropRecord | undefined; readonly container: PlantContainer | null },
): Pick<PlantDetail, 'actions' | 'addAgain'> {
  const addAgain = addAgainFor(planting, where);
  return { actions: actionsOf(planting, stages, shown, addAgain !== null), addAgain };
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
    readonly done: readonly DoneJob[];
    readonly readyAbout: CalendarDay | null;
  },
): PlantDetail | null {
  const groups = plantGroups(space, garden.crops, garden.climate, context.shown);
  const group = groupNamed(groups, plantingId);
  const planting = space.plantings.find((held) => held.id === plantingId);
  if (group === null || planting === undefined) return null;
  const stages = stagesOf(garden, planting, context.shown);
  const crop = garden.crops.get(planting.crop_slug);
  const container = containerOf(space, group.containerId, context.units);
  return {
    spaceId: space.id,
    plantingId,
    spaceName: space.name,
    cropName: group.cropName,
    title: group.title,
    subtitle: plantSubtitle(plantStatusLine(group.state), space.name, container?.label ?? null),
    container,
    tooShallow: hasEnded(planting.status)
      ? null
      : tooShallowFor(space, planting, crop, context.units),
    count: group.count,
    status: planting.status,
    endedOn: planting.ended_said_on ?? null,
    ...endedChoicesOf(planting, stages, context.shown, { crop, container }),
    stages,
    comingUp: context.comingUp,
    tooLateNotice: dueTooLateNotice(tasks, plantingId),
    tasks: tasksOn(tasks, plantingId, garden),
    waiting: waitingToSow(space, garden.crops, context.held, plantingId, context.shown),
    timeline: timelineOf(planting, crop, context),
  };
}
