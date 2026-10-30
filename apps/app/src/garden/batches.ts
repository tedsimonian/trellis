import type { GardenSpace } from '@trellis/domain';

function plantingsByCropAndContainer(space: GardenSpace): ReadonlyMap<string, readonly string[]> {
  const held = new Map<string, string[]>();
  for (const planting of space.plantings) {
    const key = `${planting.container_id}\u0000${planting.crop_slug}`;
    const ids = held.get(key) ?? [];
    ids.push(planting.id);
    held.set(key, ids);
  }
  return held;
}

export function batchOrdinals(space: GardenSpace): ReadonlyMap<string, number> {
  const ordinals = new Map<string, number>();
  for (const ids of plantingsByCropAndContainer(space).values()) {
    if (ids.length < 2) continue;
    ids.forEach((id, index) => ordinals.set(id, index + 1));
  }
  return ordinals;
}
