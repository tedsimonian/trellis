import type { Container, GardenSpace, Planting } from '@trellis/domain';

import type { WireSeededSeason } from './wire-season';

/**
 * Compares two arrays item by item, by identity rather than by value.
 */
export function sameItems<Item>(was: readonly Item[], is: readonly Item[]): boolean {
  return was.length === is.length && was.every((item, at) => item === is[at]);
}

export function mappedOrSame<Item>(items: Item[], change: (item: Item) => Item): Item[];
export function mappedOrSame<Item>(
  items: readonly Item[],
  change: (item: Item) => Item,
): readonly Item[];
export function mappedOrSame<Item>(
  items: readonly Item[],
  change: (item: Item) => Item,
): readonly Item[] {
  const changed = items.map((item) => change(item));
  return sameItems(items, changed) ? items : changed;
}

export function withPlantingsMapped(
  space: GardenSpace,
  change: (planting: Planting) => Planting,
): GardenSpace {
  const plantings = mappedOrSame(space.plantings, change);
  return plantings === space.plantings ? space : { ...space, plantings };
}

export function withContainersMapped(
  space: GardenSpace,
  change: (container: Container) => Container,
): GardenSpace {
  const containers = mappedOrSame(space.containers, change);
  return containers === space.containers ? space : { ...space, containers };
}

export function withSpacesMapped(
  wire: WireSeededSeason,
  change: (space: GardenSpace) => GardenSpace,
): WireSeededSeason {
  const spaces = mappedOrSame(wire.spaces, change);
  return spaces === wire.spaces ? wire : { ...wire, spaces };
}
