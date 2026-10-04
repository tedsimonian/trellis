import type { Planting } from '@trellis/domain';

export function plantCount(plantings: readonly Planting[]): number {
  return plantings.reduce((total, planting) => total + planting.quantity, 0);
}
