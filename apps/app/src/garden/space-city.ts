import type { GardenSpace } from '@trellis/domain';

import { MOVES_YOUR_WHOLE_GARDEN, CITY } from './copy';

export interface CityRow {
  readonly label: string;
  readonly value: string;
  readonly caption: string;
}

export function cityRow(space: GardenSpace): CityRow {
  return { label: CITY, value: space.location.label, caption: MOVES_YOUR_WHOLE_GARDEN };
}
