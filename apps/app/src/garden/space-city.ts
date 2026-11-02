import type { GardenSpace } from '@trellis/domain';

import { CHANGE_IN_YOU_LOCATION, CITY } from './copy';

export interface CityRow {
  readonly label: string;
  readonly value: string;
  readonly caption: string;
}

export function cityRow(space: GardenSpace): CityRow {
  return { label: CITY, value: space.location.label, caption: CHANGE_IN_YOU_LOCATION };
}
