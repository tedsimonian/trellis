import type { CalendarDay, GardenSpace, TaskCandidate, TaskFamily } from '@trellis/domain';
import { lastUsableDate, putsShadeUp } from '@trellis/domain';
import { plantingAfterShading } from '@trellis/task-engine';

import { fromCompletions, type Season } from '../model/season';
import type { WireSeededSeason } from '../model/wire-season';
import type { AnswerLog } from '../model/answer-log';
import { withPlantingsMapped, withSpacesMapped } from '../model/unchanged';

export interface Shading {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly family: TaskFamily;
  readonly until: CalendarDay;
}

function shadingBehind(candidate: TaskCandidate): Shading | null {
  const { garden_space_id: spaceId, planting_id: plantingId, family } = candidate;
  if (plantingId === null) return null;
  if (!putsShadeUp(family)) return null;
  return { spaceId, plantingId, family, until: lastUsableDate(candidate) };
}

export function shadingsFrom(season: Season, log: AnswerLog): readonly Shading[] {
  return fromCompletions(season, log, shadingBehind);
}

function shadedSpace(space: GardenSpace, shading: Shading): GardenSpace {
  if (space.id !== shading.spaceId) return space;
  return withPlantingsMapped(space, (planting) =>
    planting.id === shading.plantingId
      ? plantingAfterShading(planting, shading.family, shading.until)
      : planting,
  );
}

export function withShadings(
  wire: WireSeededSeason,
  shadings: readonly Shading[],
): WireSeededSeason {
  return shadings.reduce<WireSeededSeason>(
    (carried, shading) => withSpacesMapped(carried, (space) => shadedSpace(space, shading)),
    wire,
  );
}
