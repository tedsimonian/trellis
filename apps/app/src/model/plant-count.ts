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

export function plantCount(plantings: readonly Planting[]): number {
  return plantings.reduce(
    (total, planting) => (COUNTED_BY_STATUS[planting.status] ? total + planting.quantity : total),
    0,
  );
}
