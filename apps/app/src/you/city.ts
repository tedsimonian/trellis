import type { ClimateCell, Location } from '@trellis/domain';

import type { Season } from '../model/season';

export interface AccountCity {
  readonly location: Location;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
}

export function gardenCity(season: Season): AccountCity {
  return {
    location: season.spaces[0].location,
    climate: season.climate,
    climateWarning: season.climateWarning,
  };
}
