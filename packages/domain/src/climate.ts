import { z } from 'zod';

import { zoneSourceSchema } from './generated/enums.js';

export const MAX_DAY_OF_YEAR = 366;

export const frostDateBandSchema = z.strictObject({
  p10_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
  p50_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
  p90_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR),
});
export type FrostDateBand = z.infer<typeof frostDateBandSchema>;

export const climateCellSchema = z.strictObject({
  cell_key: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  hardiness_zone: z.string().min(1),
  /** An official zone map beats a derived one: a reanalysis grid cannot see an urban heat island and runs about half a zone cold. */
  zone_source: zoneSourceSchema,
  derived_hardiness_zone: z.string().min(1).optional(),
  mean_annual_extreme_min_c: z.number(),
  last_spring_frost: frostDateBandSchema,
  first_autumn_frost: frostDateBandSchema,
  growing_season_days: z.number().int().positive(),
  soil_temp_10c_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable(),
  /** The median day after the last night under `TENDER_PLANT_OUT_MIN_NIGHT_C` before midsummer. Null where that median is midsummer. */
  warm_nights_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable().default(null),
  /** The median day soil reaches `WARM_SOIL_TEMPERATURE_C`, among the years it does. Null where `warm_soil_never` is not false. */
  warm_soil_day_of_year: z.number().int().min(1).max(MAX_DAY_OF_YEAR).nullable().default(null),
  /** True where most years' soil never reaches `WARM_SOIL_TEMPERATURE_C`. Null where nobody has worked it out: decisions/0115. */
  warm_soil_never: z.boolean().nullable().default(null),
  source_note: z.string().min(1),
  computed_at: z.string().min(1),
});
export type ClimateCell = z.infer<typeof climateCellSchema>;

export function hardinessZoneNumber(label: string): number | null {
  const number = Number.parseInt(label, 10);
  return Number.isNaN(number) ? null : number;
}
