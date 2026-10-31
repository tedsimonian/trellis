import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type TaskCandidate,
  type TaskFamily,
} from '@trellis/domain';
import {
  hardeningRunLength,
  plantingAfterCompletedTask,
  plantingAfterHardeningDay,
  plantingAfterHardeningDays,
  plantingAfterHarvest,
  plantingIdsWateredBy,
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
  readonly everyDay: boolean;
  readonly since: CalendarDay;
}

function firstHardeningCards(byId: ReadonlyMap<string, TaskCandidate>): ReadonlyMap<string, Date> {
  const first = new Map<string, Date>();
  for (const candidate of byId.values()) {
    if (candidate.family !== 'harden_off' || candidate.planting_id === null) continue;
    const held = first.get(candidate.planting_id);
    if (held === undefined || candidate.window_start.getTime() < held.getTime()) {
      first.set(candidate.planting_id, candidate.window_start);
    }
  }
  return first;
}

function workBehind(
  candidate: TaskCandidate | undefined,
  firstHardening: ReadonlyMap<string, Date>,
  on: CalendarDay,
  answer: HarvestAnswer,
  everyDay: boolean,
): readonly WorkDone[] {
  if (candidate === undefined) return [];
  const { garden_space_id: spaceId, family } = candidate;
  const plantingIds =
    family === 'harvest' ? plantingIdsWateredBy(candidate) : plantingIdOf(candidate);
  const opened =
    candidate.planting_id === null ? undefined : firstHardening.get(candidate.planting_id);
  const since = formatIsoDate(opened ?? candidate.window_start);
  return plantingIds.map((plantingId) => ({
    spaceId,
    plantingId,
    family,
    on,
    answer,
    everyDay,
    since,
  }));
}

function plantingIdOf(candidate: TaskCandidate): readonly string[] {
  return candidate.planting_id === null ? [] : [candidate.planting_id];
}

export function workDoneFrom(season: Season, log: AnswerLog): readonly WorkDone[] {
  const byId = candidatesById(season);
  const firstHardening = firstHardeningCards(byId);
  const done: WorkDone[] = [];
  for (const completion of completions(log)) {
    const answer: HarvestAnswer =
      completion.lastOfIt === true ? 'that_was_the_last_of_it' : 'the_usual';
    done.push(
      ...workBehind(
        byId.get(completion.taskId),
        firstHardening,
        completion.effectiveOn,
        answer,
        completion.everyDay === true,
      ),
    );
  }
  return done;
}

function hardenedPlanting(planting: Planting, work: WorkDone, runLength: number): Planting {
  return work.everyDay
    ? plantingAfterHardeningDays(planting, work.on, work.since, runLength)
    : plantingAfterHardeningDay(planting, work.on);
}

function hardenedSpace(space: GardenSpace, crop: CropRecord, work: WorkDone): GardenSpace {
  const runLength = hardeningRunLength(crop);
  const group = new Set(plantingsHardeningOff(space, crop).map((one) => one.id));
  const plantings = space.plantings.map((planting) =>
    group.has(planting.id) ? hardenedPlanting(planting, work, runLength) : planting,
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
  if (work.family === 'harden_off') return hardenedSpace(space, crop, work);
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
