import type { GardenSpace } from '@trellis/domain';

import { MOVES_YOUR_WHOLE_GARDEN, CITY } from './copy';

export interface CityRow {
  readonly label: string;
  readonly caption: string;
}

export function cityRow(space: GardenSpace): CityRow {
  return { label: CITY, caption: `${space.location.label}\n${MOVES_YOUR_WHOLE_GARDEN}` };
}
