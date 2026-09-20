import type { GardenSpace } from '@trellis/domain';

export function isTheOnlyContainer(space: GardenSpace | undefined, containerId: string): boolean {
  if (space === undefined) return false;
  return space.containers.length <= 1 && space.containers.some((one) => one.id === containerId);
}

export function isTheOnlySpace(spaces: readonly GardenSpace[]): boolean {
  return spaces.length <= 1;
}
