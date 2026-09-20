import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  GardenSpace,
  Planting,
  TaskCandidate,
  TaskFamily,
} from '@trellis/domain';
import {
  plantingAfterCompletedTask,
  plantingAfterHardeningDay,
  plantingAfterHarvest,
  plantingsHardeningOff,
  type HarvestAnswer,
} from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../model/answer-log';

export interface WorkDone {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly family: TaskFamily;
  readonly on: CalendarDay;
  readonly answer: HarvestAnswer;
}

function workBehind(
  candidate: TaskCandidate | undefined,
  on: CalendarDay,
  answer: HarvestAnswer,
): WorkDone | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, family } = candidate;
  if (plantingId === null) return null;
  return { spaceId, plantingId, family, on, answer };
}

export function workDoneFrom(season: Season, log: AnswerLog): readonly WorkDone[] {
  const byId = candidatesById(season);
  const done: WorkDone[] = [];
  for (const completion of completions(log)) {
    const answer: HarvestAnswer =
      completion.lastOfIt === true ? 'that_was_the_last_of_it' : 'the_usual';
    const work = workBehind(byId.get(completion.taskId), completion.effectiveOn, answer);
    if (work !== null) done.push(work);
  }
  return done;
}

function hardenedSpace(space: GardenSpace, crop: CropRecord, on: CalendarDay): GardenSpace {
  const group = new Set(plantingsHardeningOff(space, crop).map((one) => one.id));
  const plantings = space.plantings.map((planting) =>
    group.has(planting.id) ? plantingAfterHardeningDay(planting, on) : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

function movedPlanting(planting: Planting, crop: CropRecord, work: WorkDone): Planting {
  if (planting.id !== work.plantingId) return planting;
  const moved = plantingAfterCompletedTask(crop, planting, work.family, work.on);
  return work.family === 'harvest' ? plantingAfterHarvest(crop, moved, work.answer) : moved;
}

function workedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  work: WorkDone,
): GardenSpace {
  if (space.id !== work.spaceId) return space;
  const named = space.plantings.find((planting) => planting.id === work.plantingId);
  const crop = named === undefined ? undefined : crops.get(named.crop_slug);
  if (crop === undefined) return space;
  if (work.family === 'harden_off') return hardenedSpace(space, crop, work.on);
  const plantings = space.plantings.map((planting) => movedPlanting(planting, crop, work));
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withWorkDone(wire: WireSeededSeason, work: readonly WorkDone[]): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return work.reduce<WireSeededSeason>((carried, one) => {
    const spaces = carried.spaces.map((space) => workedSpace(space, crops, one));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
