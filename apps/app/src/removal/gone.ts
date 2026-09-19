import type { GardenSpace } from '@trellis/domain';

import type { WireSeededSeason } from '../generated/seeded-season';

import type { Removal } from './what-goes';

export function isTheOnlySpace(spaces: readonly GardenSpace[]): boolean {
  return spaces.length <= 1;
}

export function isTheOnlyContainer(space: GardenSpace | undefined, containerId: string): boolean {
  if (space === undefined) return false;
  return space.containers.length <= 1 && space.containers.some((one) => one.id === containerId);
}

function isTheLastOfItsKind(wire: WireSeededSeason, removal: Removal): boolean {
  if (removal.kind === 'space') return isTheOnlySpace(wire.spaces);
  if (removal.kind !== 'container') return false;
  return isTheOnlyContainer(
    wire.spaces.find((space) => space.id === removal.spaceId),
    removal.containerId,
  );
}

function withoutContainer(space: GardenSpace, containerId: string): GardenSpace {
  return {
    ...space,
    containers: space.containers.filter((container) => container.id !== containerId),
    plantings: space.plantings.filter((planting) => planting.container_id !== containerId),
  };
}

function withoutPlanting(space: GardenSpace, plantingId: string): GardenSpace {
  return {
    ...space,
    plantings: space.plantings.filter((planting) => planting.id !== plantingId),
  };
}

function withoutOneThing(spaces: readonly GardenSpace[], removal: Removal): readonly GardenSpace[] {
  if (removal.kind === 'account') return spaces;
  if (removal.kind === 'space') return spaces.filter((space) => space.id !== removal.spaceId);
  return spaces.map((space) => {
    if (space.id !== removal.spaceId) return space;
    return removal.kind === 'container'
      ? withoutContainer(space, removal.containerId)
      : withoutPlanting(space, removal.plantingId);
  });
}

function sameSpaces(was: readonly GardenSpace[], is: readonly GardenSpace[]): boolean {
  return was.length === is.length && was.every((space, at) => space === is[at]);
}

export function withoutRemoved(wire: WireSeededSeason, removal: Removal): WireSeededSeason {
  if (removal.kind === 'account') return wire;
  if (isTheLastOfItsKind(wire, removal)) return wire;
  const spaces = withoutOneThing(wire.spaces, removal);
  if (sameSpaces(wire.spaces, spaces)) return wire;
  return { ...wire, spaces };
}
