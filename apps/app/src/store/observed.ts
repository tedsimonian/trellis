import type { CropRecord } from '@trellis/crop-schema/pure';
import type { CalendarDay, GardenSpace, Planting, StageKey, TaskCandidate } from '@trellis/domain';
import {
  plantingAfterLookSaidNotYet,
  plantingAfterObservation,
  stageObservedBy,
} from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../model/wire-season';
import { standingAnswers, type AnswerLog, type AnswerRecord } from '../model/answer-log';

export interface Observation {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly stageKey: StageKey;
  readonly on: CalendarDay;
  readonly saw: boolean;
}

function observationBehind(
  candidate: TaskCandidate | undefined,
  on: CalendarDay,
  saw: boolean,
): Observation | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId } = candidate;
  const stageKey = stageObservedBy(candidate.template_id);
  if (plantingId === null || stageKey === null) return null;
  return { spaceId, plantingId, stageKey, on, saw };
}

function lookAnswerOf(
  record: AnswerRecord,
): { readonly on: CalendarDay; readonly saw: boolean } | null {
  if (record.answer === 'done') return { on: record.effectiveOn, saw: true };
  if (record.answer === 'not-yet') return { on: record.answeredOn, saw: false };
  return null;
}

export function observationsFrom(season: Season, log: AnswerLog): readonly Observation[] {
  const byId = candidatesById(season);
  const seen: Observation[] = [];
  for (const record of standingAnswers(log)) {
    const look = lookAnswerOf(record);
    if (look === null) continue;
    const observation = observationBehind(byId.get(record.taskId), look.on, look.saw);
    if (observation !== null) seen.push(observation);
  }
  return seen;
}

function observedPlanting(
  planting: Planting,
  crop: CropRecord | undefined,
  observation: Observation,
): Planting {
  if (crop === undefined) return planting;
  return observation.saw
    ? plantingAfterObservation(crop, planting, observation.stageKey, observation.on)
    : plantingAfterLookSaidNotYet(crop, planting, observation.stageKey, observation.on);
}

function observedSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  observation: Observation,
): GardenSpace {
  if (space.id !== observation.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === observation.plantingId
      ? observedPlanting(planting, crops.get(planting.crop_slug), observation)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withObservations(
  wire: WireSeededSeason,
  observations: readonly Observation[],
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return observations.reduce<WireSeededSeason>((carried, observation) => {
    const spaces = carried.spaces.map((space) => observedSpace(space, crops, observation));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
