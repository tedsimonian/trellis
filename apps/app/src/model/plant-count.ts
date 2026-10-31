import type { Planting, PlantingStatus } from '@trellis/domain';

const COUNTED_BY_STATUS: Readonly<Record<PlantingStatus, boolean>> = {
  planned: true,
  active: true,
  overwintering: true,
  dormant: true,
  harvested: false,
  failed: false,
  removed: false,
};

export function takesRoom(planting: Planting): boolean {
  return COUNTED_BY_STATUS[planting.status];
}

function countWhere(plantings: readonly Planting[], counted: boolean): number {
  return plantings.reduce(
    (total, planting) =>
      COUNTED_BY_STATUS[planting.status] === counted ? total + planting.quantity : total,
    0,
  );
}

export function plantCount(plantings: readonly Planting[]): number {
  return countWhere(plantings, true);
}

export function pastPlantCount(plantings: readonly Planting[]): number {
  return countWhere(plantings, false);
}
