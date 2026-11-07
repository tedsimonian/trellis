import { takesRoom, type Planting } from '@trellis/domain';

export const GROUP_FLOOR = 1;

function countWhere(plantings: readonly Planting[], counted: boolean): number {
  return plantings.reduce(
    (total, planting) => (takesRoom(planting) === counted ? total + planting.quantity : total),
    0,
  );
}

export function plantCount(plantings: readonly Planting[]): number {
  return countWhere(plantings, true);
}

export function pastPlantCount(plantings: readonly Planting[]): number {
  return countWhere(plantings, false);
}
