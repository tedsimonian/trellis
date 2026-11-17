import { z } from 'zod';

import { calendarDaySchema, positiveIntSchema, unitIntervalSchema } from './brands.js';

import {
  frostBandSchema,
  type FrostBand,
  frostProbabilityResolutionSchema,
  temperatureSourceSchema,
} from './generated/enums.js';

export type FrostLikelihood = FrostBand;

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
