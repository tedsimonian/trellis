import { z } from 'zod';

import { zoneSourceSchema } from './generated/enums.js';

export const MAX_DAY_OF_YEAR = 366;

export const frostDateSpreadSchema = z.strictObject({
  p10_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
  p50_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
  p90_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
});
export type FrostDateSpread = z.infer<typeof frostDateSpreadSchema>;

export const climateCellSchema = z.strictObject({
  cell_key: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  hardiness_zone: z.string().min(1),
  zone_source: zoneSourceSchema,
  derived_hardiness_zone: z.string().min(1).optional(),
  mean_annual_extreme_min_c: z.number(),
  last_spring_frost: frostDateSpreadSchema,
  first_autumn_frost: frostDateSpreadSchema,
  growing_season_days: z.number().int().positive(),
  soil_temp_10c_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable(),
  warm_nights_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable().default(null),
  warm_soil_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable().default(null),
  warm_soil_never: z.boolean().nullable().default(null),
  source_note: z.string().min(1),
  computed_at: z.string().min(1),
});
export type ClimateCell = z.infer<typeof climateCellSchema>;

export function hardinessZoneNumber(label: string): number | null {
  const number = Number.parseInt(label, 10);
  return Number.isNaN(number) ? null : number;
}
