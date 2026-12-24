import { z } from 'zod';

import { dayOfYear, fromDayOfYear, MILLISECONDS_PER_DAY } from './clock.js';
import { zoneSourceSchema } from './generated/enums.js';

export const MAX_DAY_OF_YEAR = 366;

export const MIDSUMMER_DAY_OF_YEAR = 182;

export const FIRST_DAY_OF_THE_YEAR = 1;

export const LAST_DAY_OF_A_COMMON_YEAR = 365;

const SHORTEST_GROWING_SEASON_DAYS = 1;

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

/**
 * Reports whether the frost-free months run across New Year, which is the southern growing season.
 */
export function frostSeasonWrapsTheYear(climate: ClimateCell): boolean {
  return climate.first_autumn_frost.p50_day_of_year < climate.last_spring_frost.p50_day_of_year;
}

/**
 * Counts the frost-free days from the median last frost to the median first frost, wrapping the
 * year where the first frost falls on an earlier calendar day than the last frost.
 */
export function growingSeasonLength(lastSpringDay: number, firstAutumnDay: number): number {
  if (firstAutumnDay >= lastSpringDay) {
    return Math.max(SHORTEST_GROWING_SEASON_DAYS, firstAutumnDay - lastSpringDay);
  }
  return Math.max(
    SHORTEST_GROWING_SEASON_DAYS,
    LAST_DAY_OF_A_COMMON_YEAR - lastSpringDay + firstAutumnDay,
  );
}

/**
 * Dates a climate day in the season that begins in `seasonYear`. A wrapped season keeps days
 * before midsummer in the following calendar year, so an April frost still ends a season that
 * started the previous October.
 */
export function dateOfClimateDayInSeason(
  climate: ClimateCell,
  seasonYear: number,
  day: number,
): Date {
  const year =
    frostSeasonWrapsTheYear(climate) && day < MIDSUMMER_DAY_OF_YEAR ? seasonYear + 1 : seasonYear;
  return fromDayOfYear(year, day);
}

/**
 * Names the season a calendar day belongs to. A wrapped season that ends in April still owns
 * January to April of the next calendar year.
 */
export function seasonYearOfDay(climate: ClimateCell, at: Date): number {
  const year = at.getUTCFullYear();
  if (!frostSeasonWrapsTheYear(climate)) return year;
  return dayOfYear(at) < MIDSUMMER_DAY_OF_YEAR ? year - 1 : year;
}

/**
 * Counts the days from `at` until the median first autumn frost, or zero once that frost has
 * passed and the next season has not begun.
 */
export function daysLeftInGrowingSeason(climate: ClimateCell, at: Date): number {
  const firstFrost = dateOfClimateDayInSeason(
    climate,
    seasonYearOfDay(climate, at),
    climate.first_autumn_frost.p50_day_of_year,
  );
  if (at.getTime() > firstFrost.getTime()) return 0;
  const remaining = Math.round((firstFrost.getTime() - at.getTime()) / MILLISECONDS_PER_DAY);
  return Math.min(Math.max(remaining, 0), climate.growing_season_days);
}
