import type { CalendarDay, GardenSpace, TaskCandidate, TaskFamily } from '@trellis/domain';
import { watersThePlant } from '@trellis/domain';
import { plantingAfterWatering, plantingIdsWateredBy } from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../model/answer-log';

export interface Watering {
  readonly spaceId: string;
  readonly plantingIds: readonly string[];
  readonly family: TaskFamily;
  readonly on: CalendarDay;
}

function wateringBehind(candidate: TaskCandidate | undefined, on: CalendarDay): Watering | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, family } = candidate;
  if (!watersThePlant(family)) return null;
  const plantingIds = plantingIdsWateredBy(candidate);
  if (plantingIds.length === 0) return null;
  return { spaceId, plantingIds, family, on };
}

export function wateringsFrom(season: Season, log: AnswerLog): readonly Watering[] {
  const byId = candidatesById(season);
  const watered: Watering[] = [];
  for (const completion of completions(log)) {
    const watering = wateringBehind(byId.get(completion.taskId), completion.effectiveOn);
    if (watering !== null) watered.push(watering);
  }
  return watered;
}

function wateredSpace(space: GardenSpace, watering: Watering): GardenSpace {
  if (space.id !== watering.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    watering.plantingIds.includes(planting.id)
      ? plantingAfterWatering(planting, watering.family, watering.on)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withWaterings(
  wire: WireSeededSeason,
  waterings: readonly Watering[],
): WireSeededSeason {
  return waterings.reduce<WireSeededSeason>((carried, watering) => {
    const spaces = carried.spaces.map((space) => wateredSpace(space, watering));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
