import { z } from 'zod';

import { calendarDaySchema, positiveIntSchema, unitIntervalSchema } from './brands.js';

import {
  frostBandSchema,
  frostProbabilityResolutionSchema,
  temperatureSourceSchema,
} from './generated/enums.js';

const forecastDayFactsSchema = z.strictObject({
  date: calendarDaySchema,
  temperature_min_c: z.number(),
  temperature_max_c: z.number(),
  precipitation_mm: z.number().min(0),
  precipitation_probability: unitIntervalSchema.nullable(),
  soil_temperature_c: z.number().nullable(),
  sunshine_fraction: unitIntervalSchema.nullable().default(null),
  /** Open-Meteo answers wind in kilometres per hour, so the stored figure is the source's own number. */
  wind_speed_max_kmh: z.number().min(0).nullable().default(null),
  /** The FAO-56 reference evapotranspiration the source publishes, in millimetres so it reads against the rainfall. */
  reference_evapotranspiration_mm: z.number().min(0).nullable().default(null),
  /** Open-Meteo's best_match picks a different national model per location, so it is not the median of those models. */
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

// Past about a week the ensemble spread stops growing, so the extra days are climatology rather than this year's weather.
export const forecastSchema = z.strictObject({
  cell_key: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  issued_at: z.string().min(1),
  provenance: z.string().min(1),
  days: z.array(forecastDaySchema),
  /** Days before the first forecast day that the source measured. A day it left out is absent, never zero. */
  recent_rain: z.array(recentRainDaySchema).default([]),
});
export type Forecast = z.infer<typeof forecastSchema>;

export const weatherObservationSchema = z.strictObject({
  date: calendarDaySchema,
  precipitation_mm: z.number().min(0),
  temperature_min_c: z.number().nullable(),
  source: z.enum(['grid', 'user_confirmed']),
});
export type WeatherObservation = z.infer<typeof weatherObservationSchema>;
