import { z } from 'zod';

import { calendarDaySchema, positiveIntSchema, unitIntervalSchema } from './brands.js';

import {
  frostBandSchema,
  type FrostBand,
  frostProbabilityResolutionSchema,
  temperatureSourceSchema,
} from './generated/enums.js';

export type FrostLikelihood = FrostBand;

const nightAheadSchema = z.strictObject({
  temperature_min_c: z.number(),
  frost_probability: unitIntervalSchema,
  frost_band: frostBandSchema,
  frost_member_count: positiveIntSchema,
});
export type NightAhead = z.infer<typeof nightAheadSchema>;

const forecastDayFactsSchema = z.strictObject({
  date: calendarDaySchema,
  temperature_min_c: z.number(),
  temperature_max_c: z.number(),
  precipitation_mm: z.number().min(0),
  precipitation_probability: unitIntervalSchema.nullable(),
  soil_temperature_c: z.number().nullable(),
  sunshine_fraction: unitIntervalSchema.nullable().default(null),
  wind_speed_max_kmh: z.number().min(0).nullable().default(null),
  reference_evapotranspiration_mm: z.number().min(0).nullable().default(null),
  temperature_min_source: temperatureSourceSchema.nullable().default(null),
  temperature_max_source: temperatureSourceSchema.nullable().default(null),
  frost_probability_resolution: frostProbabilityResolutionSchema,
  night_ahead: nightAheadSchema.optional(),
});

export const frostAnsweredDaySchema = forecastDayFactsSchema.extend({
  frost_probability: unitIntervalSchema,
  frost_band: frostBandSchema,
  frost_member_count: positiveIntSchema,
});
export type FrostAnsweredDay = z.infer<typeof frostAnsweredDaySchema>;

export const frostUnansweredDaySchema = forecastDayFactsSchema.extend({
  frost_probability: z.null(),
  frost_band: z.null(),
  frost_member_count: z.literal(0),
});

export const forecastDaySchema = z.union([frostAnsweredDaySchema, frostUnansweredDaySchema]);
export type ForecastDay = z.infer<typeof forecastDaySchema>;

export function frostWasAnswered(day: ForecastDay): day is FrostAnsweredDay {
  return day.frost_band !== null;
}

/**
 * Reports whether the forecast settled the night that begins on this day's evening. The day's own
 * low runs midnight to midnight, so it never stands in for that night.
 */
export function nightWasAnswered(
  day: ForecastDay,
): day is ForecastDay & { readonly night_ahead: NightAhead } {
  return day.night_ahead !== undefined;
}

const recentRainDaySchema = z.strictObject({
  date: calendarDaySchema,
  precipitation_mm: z.number().min(0),
});
export type RecentRainDay = z.infer<typeof recentRainDaySchema>;

export const forecastSchema = z.strictObject({
  cell_key: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  issued_at: z.string().min(1),
  provenance: z.string().min(1),
  days: z.array(forecastDaySchema),
  recent_rain: z.array(recentRainDaySchema).default([]),
});
export type Forecast = z.infer<typeof forecastSchema>;
