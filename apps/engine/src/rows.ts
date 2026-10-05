import {
  containerDepthBandSchema,
  containerKindSchema,
  containerLengthBandSchema,
  exposureSchema,
  greenhouseHeatingSchema,
  greenhouseReadingKindSchema,
  greenhouseReadingSourceSchema,
  greenhouseShadingSchema,
  greenhouseStructureSchema,
  greenhouseThermometerSchema,
  greenhouseVentilationSchema,
  growingMediumSchema,
  growLightSchema,
  locationSourceSchema,
  plantingSourceSchema,
  plantingStatusSchema,
  positiveIntSchema,
  readinessMarkSchema,
  shadeLevelSchema,
  spacePlacementSchema,
  spacePurposeSchema,
  stageKeySchema,
  supplyKindSchema,
  taskCandidateStatusSchema,
  taskStatusSchema,
  temperatureUnitSchema,
  timePeriodSchema,
  timeUnitSchema,
  unitSystemSchema,
  urgencySchema,
  zoneSourceSchema,
} from '@trellis/domain';
import { z } from 'zod';

// PostgREST writes a `timestamptz` as an ISO 8601 string and a `date` as `YYYY-MM-DD`.
// https://postgrest.org/en/stable/references/api/resource_representation.html
const timestampSchema = z.string().min(1);

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);

export const spaceRowSchema = z.object({
  id: z.uuid(),
  profile_id: z.uuid(),
  name: z.string().min(1),
  exposure: exposureSchema,
  placement: spacePlacementSchema,
  purpose: spacePurposeSchema.nullable(),
  location_id: z.uuid(),
  aspect_degrees: z.number().nullable(),
  has_window: z.boolean().nullable(),
  sun_hours_estimate: z.number().nullable(),
  shade_level: shadeLevelSchema,
  grow_light: growLightSchema,
  resting_since: z.string().nullable(),
});
export type SpaceRow = z.infer<typeof spaceRowSchema>;

export const locationRowSchema = z.object({
  id: z.uuid(),
  label: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  country: z.string().length(2),
  admin1: z.string().nullable(),
  source: locationSourceSchema,
});
export type LocationRow = z.infer<typeof locationRowSchema>;

export const profileRowSchema = z.object({
  id: z.uuid(),
  timezone: z.string().min(1),
  locale: z.string().min(1),
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
  time_investment_amount: positiveIntSchema,
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});
export type ProfileRow = z.infer<typeof profileRowSchema>;

export const containerRowSchema = z.object({
  id: z.uuid(),
  kind: containerKindSchema,
  label: z.string().min(1),
  depth_cm: z.number().nullable(),
  depth_band: containerDepthBandSchema.nullable(),
  length_cm: z.number().nullable(),
  length_band: containerLengthBandSchema.nullable(),
  width_cm: z.number().nullable(),
  width_band: containerLengthBandSchema.nullable(),
  volume_l: z.number().nullable(),
  growing_medium: growingMediumSchema.nullable(),
  already_filled: z.boolean().nullable(),
  resting_since: z.string().nullable(),
  quantity: z.number().int(),
});
export type ContainerRow = z.infer<typeof containerRowSchema>;

export const plantingRowSchema = z.object({
  id: z.uuid(),
  container_id: z.uuid(),
  crop_id: z.uuid(),
  cultivar: z.string().nullable(),
  quantity: z.number().int(),
  source: plantingSourceSchema,
  status: plantingStatusSchema,
  current_stage_key: stageKeySchema,
  stage_entered_at: timestampSchema,
  started_at: timestampSchema.nullable(),
  planting_year_index: z.number().int(),
  raised_under_cover: z.boolean().nullable(),
  last_watered_on: daySchema.nullable(),
  hardening_off_days_done: z.number().int(),
  last_hardened_off_on: daySchema.nullable(),
  shade_up_until: daySchema.nullable(),
  empty_handed_pickings: z.number().int(),
  still_picking_said_on: daySchema.nullable(),
  planting_supply_marks: z
    .array(z.object({ supply: supplyKindSchema, mark: readinessMarkSchema }))
    .default([]),
  planting_jobs_done: z
    .array(z.object({ template_id: z.string().min(1), done_on: daySchema }))
    .default([]),
});
export type PlantingRow = z.infer<typeof plantingRowSchema>;

export const greenhouseProfileRowSchema = z.object({
  structure: greenhouseStructureSchema,
  heating: greenhouseHeatingSchema,
  heater_set_point_c: z.number().nullable(),
  ventilation: greenhouseVentilationSchema,
  shading: greenhouseShadingSchema,
  thermometer: greenhouseThermometerSchema,
  glazing_layers: z.number().int().nullable(),
  floor_area_m2: z.number().nullable(),
});

export const greenhouseReadingRowSchema = z.object({
  reading_kind: greenhouseReadingKindSchema,
  value: z.number(),
  observed_at: timestampSchema,
  source: greenhouseReadingSourceSchema,
});

export const cropRowSchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  published_version: z.number().int(),
  document: z.unknown(),
});
export type CropRow = z.infer<typeof cropRowSchema>;

export const climateCellRowSchema = z.object({
  cell_key: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  hardiness_zone: z.string().min(1),
  zone_source: zoneSourceSchema,
  derived_hardiness_zone: z.string().nullable(),
  mean_annual_extreme_min_c: z.number(),
  last_frost_doy_p10: z.number().int(),
  last_frost_doy_p50: z.number().int(),
  last_frost_doy_p90: z.number().int(),
  first_frost_doy_p10: z.number().int(),
  first_frost_doy_p50: z.number().int(),
  first_frost_doy_p90: z.number().int(),
  growing_season_days: z.number().int(),
  soil_temp_10c_doy: z.number().int().nullable(),
  source_note: z.string().min(1),
  computed_at: timestampSchema,
});
export type ClimateCellRow = z.infer<typeof climateCellRowSchema>;

export const taskRowSchema = z.object({
  id: z.uuid(),
  garden_space_id: z.uuid(),
  planting_id: z.uuid().nullable(),
  subject_task_id: z.uuid().nullable(),
  candidate_id: z.uuid(),
  template_id: z.string().min(1),
  slot_values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  crop_version: z.number().int().nullable(),
  headline: z.string().min(1),
  card_body: z.string().min(1),
  instructions: z.string().min(1),
  diary_headline: z.string().min(1).nullable(),
  diary_note: z.string().min(1).nullable(),
  success_criterion: z.string().min(1),
  urgency: urgencySchema,
  weather_dependent: z.boolean(),
  window_start: timestampSchema,
  window_end: timestampSchema,
  status: taskStatusSchema,
  created_at: timestampSchema,
});
export type TaskRow = z.infer<typeof taskRowSchema>;

export const taskCandidateRowSchema = z.object({
  id: z.uuid(),
  candidate_key: z.string().min(1),
  status: taskCandidateStatusSchema,
  reason: z.string().nullable(),
  template_id: z.string().min(1),
  slot_values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  urgency: urgencySchema,
  weather_dependent: z.boolean(),
  window_start: timestampSchema,
  window_end: timestampSchema,
});
