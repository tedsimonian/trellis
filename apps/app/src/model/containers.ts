import type { GardenSpace } from '@trellis/domain';

export function isTheOnlyContainer(space: GardenSpace | undefined, containerId: string): boolean {
  if (space === undefined) return false;
  return space.containers.length <= 1 && space.containers.some((one) => one.id === containerId);
}
