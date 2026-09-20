import type { CalendarDay, GardenSpace, TaskCandidate, TaskFamily } from '@trellis/domain';
import { lastUsableDate, putsShadeUp } from '@trellis/domain';
import { plantingAfterShading } from '@trellis/task-engine';

import { candidatesById, type Season } from '../model/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../model/answer-log';

export interface Shading {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly family: TaskFamily;
  readonly until: CalendarDay;
}

function shadingBehind(candidate: TaskCandidate | undefined): Shading | null {
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, family } = candidate;
  if (plantingId === null) return null;
  if (!putsShadeUp(family)) return null;
  return { spaceId, plantingId, family, until: lastUsableDate(candidate) };
}

export function shadingsFrom(season: Season, log: AnswerLog): readonly Shading[] {
  const byId = candidatesById(season);
  const shaded: Shading[] = [];
  for (const completion of completions(log)) {
    const shading = shadingBehind(byId.get(completion.taskId));
    if (shading !== null) shaded.push(shading);
  }
  return shaded;
}

function shadedSpace(space: GardenSpace, shading: Shading): GardenSpace {
  if (space.id !== shading.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === shading.plantingId
      ? plantingAfterShading(planting, shading.family, shading.until)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withShadings(
  wire: WireSeededSeason,
  shadings: readonly Shading[],
): WireSeededSeason {
  return shadings.reduce<WireSeededSeason>((carried, shading) => {
    const spaces = carried.spaces.map((space) => shadedSpace(space, shading));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
