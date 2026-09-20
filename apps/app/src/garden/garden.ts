import type { CropRecord } from '@trellis/crop-schema/pure';
import type { ClimateCell, GardenSpace } from '@trellis/domain';

import type { Season } from '../model/season';

export interface Garden {
  readonly spaces: readonly GardenSpace[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
}

export function gardenOf(season: Season): Garden {
  return { spaces: season.spaces, crops: season.crops, climate: season.climate };
}

export function spaceOf(garden: Garden, id: string | null): GardenSpace | null {
  return garden.spaces.find((space) => space.id === id) ?? garden.spaces[0] ?? null;
}

export function spaceNamed(garden: Garden, id: string): GardenSpace | null {
  return garden.spaces.find((space) => space.id === id) ?? null;
}
