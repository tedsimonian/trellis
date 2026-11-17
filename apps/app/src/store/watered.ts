import type { CalendarDay, GardenSpace, TaskCandidate, TaskFamily } from '@trellis/domain';
import { watersThePlant } from '@trellis/domain';
import { plantingAfterWatering, plantingIdsWateredBy } from '@trellis/task-engine';

import { fromCompletions, type Season } from '../model/season';
import type { WireSeededSeason } from '../model/wire-season';
import type { AnswerLog } from '../model/answer-log';
import { withPlantingsMapped, withSpacesMapped } from '../model/unchanged';

export interface Watering {
  readonly spaceId: string;
  readonly plantingIds: readonly string[];
  readonly family: TaskFamily;
  readonly on: CalendarDay;
}

function wateringBehind(candidate: TaskCandidate, on: CalendarDay): Watering | null {
  const { garden_space_id: spaceId, family } = candidate;
  if (!watersThePlant(family)) return null;
  const plantingIds = plantingIdsWateredBy(candidate);
  if (plantingIds.length === 0) return null;
  return { spaceId, plantingIds, family, on };
}

export function wateringsFrom(season: Season, log: AnswerLog): readonly Watering[] {
  return fromCompletions(season, log, wateringBehind);
}

function wateredSpace(space: GardenSpace, watering: Watering): GardenSpace {
  if (space.id !== watering.spaceId) return space;
  return withPlantingsMapped(space, (planting) =>
    watering.plantingIds.includes(planting.id)
      ? plantingAfterWatering(planting, watering.family, watering.on)
      : planting,
  );
}

export function withWaterings(
  wire: WireSeededSeason,
  waterings: readonly Watering[],
): WireSeededSeason {
  return waterings.reduce<WireSeededSeason>(
    (carried, watering) => withSpacesMapped(carried, (space) => wateredSpace(space, watering)),
    wire,
  );
}
