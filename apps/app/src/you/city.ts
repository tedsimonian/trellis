import {
  climateCellSchema,
  locationSchema,
  type ClimateCell,
  type Location,
} from '@trellis/domain';
import { z } from 'zod';

import type { Season } from '../model/season';

export interface AccountCity {
  readonly location: Location;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
}

const accountCitySchema = z.strictObject({
  location: locationSchema,
  climate: climateCellSchema,
  climateWarning: z.string().nullable(),
});

export function accountCityFrom(raw: unknown): AccountCity | null {
  const parsed = accountCitySchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function cityOf(season: Season, stored: AccountCity | null): AccountCity {
  if (stored !== null) return stored;
  return {
    location: season.spaces[0].location,
    climate: season.climate,
    climateWarning: season.climateWarning,
  };
}
