import type { GardenSpace } from '@trellis/domain';

export function isTheOnlySpace(spaces: readonly GardenSpace[]): boolean {
  return spaces.length <= 1;
}
