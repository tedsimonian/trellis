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

export interface PlantsStanding {
  readonly growing: number;
  readonly planned: number;
}

export const NO_PLANTS_STANDING: PlantsStanding = { growing: 0, planned: 0 };

export function plantsStanding(plantings: readonly Planting[]): PlantsStanding {
  const planned = plantings.reduce(
    (total, planting) => (planting.status === 'planned' ? total + planting.quantity : total),
    0,
  );
  return { growing: plantCount(plantings) - planned, planned };
}

export function addStanding(left: PlantsStanding, right: PlantsStanding): PlantsStanding {
  return { growing: left.growing + right.growing, planned: left.planned + right.planned };
}

export function pastPlantCount(plantings: readonly Planting[]): number {
  return countWhere(plantings, false);
}
