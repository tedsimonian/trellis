import {
  type ClimateCell,
  climateCellSchema,
  containerDepthBandSchema,
  containerKindSchema,
  containerLengthBandSchema,
  containerMaterialSchema,
  containerTypeSchema,
  exposureSchema,
  type GardenSpace,
  gardenSpaceSchema,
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
  timePeriodSchema,
  timeUnitSchema,
  zoneSourceSchema,
} from '@trellis/domain';
import { z } from 'zod';

import type { RowAgreeing } from './row-agreement.js';

export const STORED_SPACE_COLUMNS = [
  'id,name,exposure,placement,purpose,aspect_degrees,has_window,sun_hours_estimate,shade_level,grow_light,created_at,resting_since,rest_offered_on,still_tending_said_on,rested_while_away_on',
  'locations!inner(id,label,latitude,longitude,timezone,country,admin1,source,climate_cell_key)',
  'containers(id,kind,type,material,label,depth_cm,depth_band,length_cm,length_band,width_cm,width_band,volume_l,growing_medium,already_filled,resting_since,quantity,archived_at)',
  'plantings(id,container_id,cultivar,quantity,source,status,current_stage_key,stage_entered_at,started_at,planting_year_index,raised_under_cover,last_watered_on,hardening_off_days_done,last_hardened_off_on,hardening_run_days,hardening_hours_shown,shade_up_until,empty_handed_pickings,still_picking_said_on,ended_at,ending_said,ended_on,ended_on_seen,last_clear_night,ending_awaits_answer,crops!inner(slug),planting_supply_marks(supply,mark),planting_jobs_done(template_id,done_on))',
].join(',');

export const STORED_GREENHOUSE_COLUMNS =
  'garden_space_id,structure,heating,heater_set_point_c,ventilation,shading,thermometer,glazing_layers,floor_area_m2';

export const STORED_GREENHOUSE_READING_COLUMNS = 'reading_kind,value,observed_at,source';

export const STORED_CELL_COLUMNS =
  'cell_key,latitude,longitude,hardiness_zone,zone_source,derived_hardiness_zone,mean_annual_extreme_min_c,last_frost_doy_p10,last_frost_doy_p50,last_frost_doy_p90,first_frost_doy_p10,first_frost_doy_p50,first_frost_doy_p90,growing_season_days,soil_temp_10c_doy,warm_nights_doy,warm_soil_doy,warm_soil_never,source_note,computed_at';

export const storedContainerRowSchema = z.object({
  id: z.string().min(1),
  kind: containerKindSchema,
  type: containerTypeSchema.nullable(),
  material: containerMaterialSchema.nullable(),
  label: z.string(),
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
  archived_at: z.string().nullable(),
});

export const storedPlantingRowSchema = z.object({
  id: z.string().min(1),
  container_id: z.string().min(1),
  cultivar: z.string().nullable(),
  quantity: z.number().int(),
  source: plantingSourceSchema,
  status: plantingStatusSchema,
  current_stage_key: stageKeySchema,
  stage_entered_at: z.string().min(1),
  started_at: z.string().nullable(),
  planting_year_index: z.number().int(),
  raised_under_cover: z.boolean().nullable(),
  last_watered_on: z.string().nullable(),
  hardening_off_days_done: z.number().int(),
  last_hardened_off_on: z.string().nullable(),
  hardening_run_days: z.number().int().nullable(),
  hardening_hours_shown: z.number().int().nullable(),
  shade_up_until: z.string().nullable(),
  empty_handed_pickings: z.number().int(),
  still_picking_said_on: z.string().nullable(),
  ended_at: z.string().nullable(),
  ending_said: z.boolean(),
  ended_on: z.string().nullable(),
  ended_on_seen: z.boolean(),
  last_clear_night: z.string().nullable(),
  ending_awaits_answer: z.boolean(),
  planting_supply_marks: z
    .array(z.object({ supply: supplyKindSchema, mark: readinessMarkSchema }))
    .default([]),
  planting_jobs_done: z
    .array(z.object({ template_id: z.string().min(1), done_on: z.string().min(1) }))
    .default([]),
  crops: z.object({ slug: z.string().min(1) }),
});

export const storedLocationRowSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  country: z.string(),
  admin1: z.string().nullable(),
  source: locationSourceSchema,
  climate_cell_key: z.string().nullable(),
});

export const storedSpaceIdentityRowSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  exposure: exposureSchema,
  placement: spacePlacementSchema,
});

export const storedSpaceRowSchema = storedSpaceIdentityRowSchema.extend({
  purpose: spacePurposeSchema.nullable(),
  aspect_degrees: z.number().nullable(),
  has_window: z.boolean().nullable(),
  sun_hours_estimate: z.number().nullable(),
  shade_level: shadeLevelSchema,
  grow_light: growLightSchema,
  created_at: z.string().min(1),
  resting_since: z.string().nullable(),
  rest_offered_on: z.string().nullable(),
  still_tending_said_on: z.string().nullable(),
  rested_while_away_on: z.string().nullable(),
  locations: storedLocationRowSchema,
  containers: z.array(storedContainerRowSchema),
  plantings: z.array(storedPlantingRowSchema),
});

export const storedGreenhouseRowSchema = z.object({
  garden_space_id: z.string().min(1),
  structure: greenhouseStructureSchema,
  heating: greenhouseHeatingSchema,
  heater_set_point_c: z.number().nullable(),
  ventilation: greenhouseVentilationSchema,
  shading: greenhouseShadingSchema,
  thermometer: greenhouseThermometerSchema,
  glazing_layers: z.number().nullable(),
  floor_area_m2: z.number().nullable(),
});

export const storedGreenhouseReadingRowSchema = z.object({
  reading_kind: greenhouseReadingKindSchema,
  value: z.number(),
  observed_at: z.string().min(1),
  source: greenhouseReadingSourceSchema,
});

export const storedCellRowSchema = z.object({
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
  warm_nights_doy: z.number().int().nullable(),
  warm_soil_doy: z.number().int().nullable(),
  warm_soil_never: z.boolean().nullable(),
  source_note: z.string().min(1),
  computed_at: z.string().min(1),
});

export const storedProfileRowSchema = z.object({
  time_investment_amount: positiveIntSchema,
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});

export type StoredSpaceRow = RowAgreeing<
  z.infer<typeof storedSpaceRowSchema>,
  'garden_spaces',
  {
    locations: { table: 'locations' };
    containers: { table: 'containers' };
    plantings: {
      table: 'plantings';
      embeds: {
        crops: { table: 'crops' };
        planting_supply_marks: { table: 'planting_supply_marks' };
        planting_jobs_done: { table: 'planting_jobs_done' };
      };
    };
  }
>;

export type StoredGreenhouseRow = RowAgreeing<
  z.infer<typeof storedGreenhouseRowSchema>,
  'greenhouse_profiles'
>;

export type StoredGreenhouseReadingRow = RowAgreeing<
  z.infer<typeof storedGreenhouseReadingRowSchema>,
  'greenhouse_readings'
>;

export type StoredCellRow = RowAgreeing<z.infer<typeof storedCellRowSchema>, 'climate_cells'>;

export type StoredProfileRow = RowAgreeing<z.infer<typeof storedProfileRowSchema>, 'profiles'>;

const ISO_DATE_LENGTH = 10;

function dayOf(instant: string): string {
  return new Date(instant).toISOString().slice(0, ISO_DATE_LENGTH);
}

function optional<TValue>(key: string, value: TValue | null): Record<string, TValue> {
  return value === null ? {} : { [key]: value };
}

function flagged(key: string, value: boolean): Record<string, true> {
  return value ? { [key]: true } : {};
}

function containerFrom(row: z.infer<typeof storedContainerRowSchema>): unknown {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    quantity: row.quantity,
    ...optional('depth_cm', row.depth_cm),
    ...optional('type', row.type),
    ...optional('material', row.material),
    ...optional('depth_band', row.depth_band),
    ...optional('length_cm', row.length_cm),
    ...optional('length_band', row.length_band),
    ...optional('width_cm', row.width_cm),
    ...optional('width_band', row.width_band),
    ...optional('volume_l', row.volume_l),
    ...optional('growing_medium', row.growing_medium),
    ...optional('already_filled', row.already_filled),
    ...optional('resting_since', row.resting_since),
  };
}

function plantingFrom(row: z.infer<typeof storedPlantingRowSchema>): unknown {
  return {
    id: row.id,
    container_id: row.container_id,
    crop_slug: row.crops.slug,
    quantity: row.quantity,
    source: row.source,
    status: row.status,
    current_stage_key: row.current_stage_key,
    stage_entered_on: dayOf(row.stage_entered_at),
    planting_year_index: row.planting_year_index,
    hardening_off_days_done: row.hardening_off_days_done,
    empty_handed_pickings: row.empty_handed_pickings,
    ...optional('cultivar', row.cultivar),
    ...optional('raised_under_cover', row.raised_under_cover),
    ...optional('started_on', row.started_at === null ? null : dayOf(row.started_at)),
    ...optional('last_watered_on', row.last_watered_on),
    ...optional('last_hardened_off_on', row.last_hardened_off_on),
    ...optional('hardening_run_days', row.hardening_run_days),
    ...optional('hardening_hours_shown', row.hardening_hours_shown),
    ...optional('shade_up_until', row.shade_up_until),
    ...optional('still_picking_said_on', row.still_picking_said_on),
    ...optional('ended_on', row.ended_on),
    ...flagged('ended_on_seen', row.ended_on_seen),
    ...optional('last_clear_night', row.last_clear_night),
    ...flagged('ending_awaits_answer', row.ending_awaits_answer),
    ...optional(
      'ended_said_on',
      row.ending_said && row.ended_at !== null ? dayOf(row.ended_at) : null,
    ),
    supply_marks: row.planting_supply_marks.map((mark) => ({
      supply: mark.supply,
      mark: mark.mark,
    })),
    jobs_done: row.planting_jobs_done.map((job) => ({
      template_id: job.template_id,
      on: job.done_on,
    })),
  };
}

function greenhouseReadingFrom(row: StoredGreenhouseReadingRow): unknown {
  return {
    kind: row.reading_kind,
    value: row.value,
    observed_at: row.observed_at,
    source: row.source,
  };
}

function greenhouseFrom(row: StoredGreenhouseRow): unknown {
  return {
    structure: row.structure,
    heating: row.heating,
    ventilation: row.ventilation,
    shading: row.shading,
    thermometer: row.thermometer,
    ...optional('heater_set_point_c', row.heater_set_point_c),
    ...optional('glazing_layers', row.glazing_layers),
    ...optional('floor_area_m2', row.floor_area_m2),
  };
}

export function gardenSpaceFrom(
  space: StoredSpaceRow,
  greenhouse: StoredGreenhouseRow | null,
  readings: readonly StoredGreenhouseReadingRow[] = [],
): GardenSpace {
  return gardenSpaceSchema.parse({
    id: space.id,
    name: space.name,
    exposure: space.exposure,
    placement: space.placement,
    location: {
      label: space.locations.label,
      latitude: space.locations.latitude,
      longitude: space.locations.longitude,
      timezone: space.locations.timezone,
      country: space.locations.country,
      source: space.locations.source,
      ...optional('admin1', space.locations.admin1),
    },
    ...optional('sun_hours_estimate', space.sun_hours_estimate),
    shade_level: space.shade_level,
    grow_light: space.grow_light,
    containers: [...space.containers].sort(byId).map(containerFrom),
    plantings: [...space.plantings].sort(byId).map(plantingFrom),
    ...optional('purpose', space.purpose),
    ...optional('aspect_degrees', space.aspect_degrees),
    ...optional('has_window', space.has_window),
    ...optional('resting_since', space.resting_since),
    ...optional('rest_offered_on', space.rest_offered_on),
    ...optional('still_tending_said_on', space.still_tending_said_on),
    ...optional('rested_while_away_on', space.rested_while_away_on),
    ...(greenhouse === null
      ? {}
      : {
          greenhouse: greenhouseFrom(greenhouse),
          greenhouse_readings: readings.map(greenhouseReadingFrom),
        }),
  });
}

function byId(left: { readonly id: string }, right: { readonly id: string }): number {
  return left.id < right.id ? -1 : Number(left.id > right.id);
}

export function climateCellFrom(row: StoredCellRow): ClimateCell {
  return climateCellSchema.parse({
    cell_key: row.cell_key,
    latitude: row.latitude,
    longitude: row.longitude,
    hardiness_zone: row.hardiness_zone,
    zone_source: row.zone_source,
    mean_annual_extreme_min_c: row.mean_annual_extreme_min_c,
    last_spring_frost: {
      p10_day_of_year: row.last_frost_doy_p10,
      p50_day_of_year: row.last_frost_doy_p50,
      p90_day_of_year: row.last_frost_doy_p90,
    },
    first_autumn_frost: {
      p10_day_of_year: row.first_frost_doy_p10,
      p50_day_of_year: row.first_frost_doy_p50,
      p90_day_of_year: row.first_frost_doy_p90,
    },
    growing_season_days: row.growing_season_days,
    soil_temp_10c_day_of_year: row.soil_temp_10c_doy,
    warm_nights_day_of_year: row.warm_nights_doy,
    warm_soil_day_of_year: row.warm_soil_doy,
    warm_soil_never: row.warm_soil_never,
    source_note: row.source_note,
    computed_at: row.computed_at,
    ...optional('derived_hardiness_zone', row.derived_hardiness_zone),
  });
}
