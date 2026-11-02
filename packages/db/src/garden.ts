import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  climateCellSchema,
  type Container,
  type ContainerDepthBand,
  type ContainerKind,
  containerDepthBandSchema,
  containerKindSchema,
  type ContainerLengthBand,
  containerLengthBandSchema,
  type ContainerMaterial,
  containerMaterialSchema,
  type ContainerType,
  containerTypeSchema,
  type Exposure,
  exposureSchema,
  type GardenSpace,
  gardenSpaceSchema,
  type GreenhouseHeating,
  greenhouseHeatingSchema,
  type GreenhouseProfile,
  type GreenhouseShading,
  greenhouseShadingSchema,
  type GreenhouseStructure,
  greenhouseStructureSchema,
  type GreenhouseThermometer,
  greenhouseThermometerSchema,
  type GreenhouseVentilation,
  greenhouseVentilationSchema,
  type GrowingMedium,
  growingMediumSchema,
  type GrowLight,
  growLightSchema,
  type LocationSource,
  locationSourceSchema,
  type Planting,
  type PlantingSource,
  plantingSourceSchema,
  type PlantingStatus,
  plantingStatusSchema,
  type PositiveInt,
  positiveIntSchema,
  type PropagationMethod,
  readinessMarkSchema,
  type ShadeLevel,
  shadeLevelSchema,
  type SpacePlacement,
  spacePlacementSchema,
  type SpacePurpose,
  spacePurposeSchema,
  type StageKey,
  stageKeySchema,
  supplyKindSchema,
  type TimeInvestment,
  timePeriodSchema,
  timeUnitSchema,
  type ZoneSource,
  zoneSourceSchema,
} from '@trellis/domain';
import { z } from 'zod';

export interface ClimateCellColumns {
  readonly cell_key: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly hardiness_zone: string;
  readonly zone_source: ZoneSource;
  readonly derived_hardiness_zone: string | null;
  readonly mean_annual_extreme_min_c: number;
  readonly last_frost_doy_p10: number;
  readonly last_frost_doy_p50: number;
  readonly last_frost_doy_p90: number;
  readonly first_frost_doy_p10: number;
  readonly first_frost_doy_p50: number;
  readonly first_frost_doy_p90: number;
  readonly growing_season_days: number;
  readonly soil_temp_10c_doy: number | null;
  readonly source_note: string;
  readonly computed_at: string;
}

export function climateCellColumns(cell: ClimateCell): ClimateCellColumns {
  return {
    cell_key: cell.cell_key,
    latitude: cell.latitude,
    longitude: cell.longitude,
    hardiness_zone: cell.hardiness_zone,
    zone_source: cell.zone_source,
    derived_hardiness_zone: cell.derived_hardiness_zone ?? null,
    mean_annual_extreme_min_c: cell.mean_annual_extreme_min_c,
    last_frost_doy_p10: cell.last_spring_frost.p10_day_of_year,
    last_frost_doy_p50: cell.last_spring_frost.p50_day_of_year,
    last_frost_doy_p90: cell.last_spring_frost.p90_day_of_year,
    first_frost_doy_p10: cell.first_autumn_frost.p10_day_of_year,
    first_frost_doy_p50: cell.first_autumn_frost.p50_day_of_year,
    first_frost_doy_p90: cell.first_autumn_frost.p90_day_of_year,
    growing_season_days: cell.growing_season_days,
    soil_temp_10c_doy: cell.soil_temp_10c_day_of_year,
    source_note: cell.source_note,
    computed_at: cell.computed_at,
  };
}

export interface ContainerColumns {
  readonly kind: ContainerKind;
  readonly type: ContainerType | null;
  readonly material: ContainerMaterial | null;
  readonly label: string;
  readonly depth_cm: number | null;
  readonly depth_band: ContainerDepthBand | null;
  readonly length_cm: number | null;
  readonly length_band: ContainerLengthBand | null;
  readonly width_cm: number | null;
  readonly width_band: ContainerLengthBand | null;
  readonly volume_l: number | null;
  readonly growing_medium: GrowingMedium | null;
  readonly already_filled: boolean | null;
  readonly quantity: PositiveInt;
}

function orNull<TValue>(value: TValue | undefined): TValue | null {
  return value ?? null;
}

export function containerColumns(container: Container): ContainerColumns {
  return {
    kind: container.kind,
    type: orNull(container.type),
    material: orNull(container.material),
    label: container.label,
    depth_cm: orNull(container.depth_cm),
    depth_band: orNull(container.depth_band),
    length_cm: orNull(container.length_cm),
    length_band: orNull(container.length_band),
    width_cm: orNull(container.width_cm),
    width_band: orNull(container.width_band),
    volume_l: orNull(container.volume_l),
    growing_medium: orNull(container.growing_medium),
    already_filled: orNull(container.already_filled),
    quantity: container.quantity,
  };
}

export interface GreenhouseColumns {
  readonly structure: GreenhouseStructure;
  readonly heating: GreenhouseHeating;
  readonly heater_set_point_c: number | null;
  readonly ventilation: GreenhouseVentilation;
  readonly shading: GreenhouseShading;
  readonly thermometer: GreenhouseThermometer;
  readonly glazing_layers: number | null;
  readonly floor_area_m2: number | null;
}

export function greenhouseColumns(greenhouse: GreenhouseProfile): GreenhouseColumns {
  return {
    structure: greenhouse.structure,
    heating: greenhouse.heating,
    heater_set_point_c: greenhouse.heater_set_point_c ?? null,
    ventilation: greenhouse.ventilation,
    shading: greenhouse.shading,
    thermometer: greenhouse.thermometer,
    glazing_layers: greenhouse.glazing_layers ?? null,
    floor_area_m2: greenhouse.floor_area_m2 ?? null,
  };
}

export function propagationMethodFor(planting: Planting, record: CropRecord): PropagationMethod {
  if (planting.source === 'seedling') return 'seedling_purchase';
  const [first] = record.sowing.propagation_methods;
  if (first === undefined) {
    throw new Error(`${record.slug} lists no propagation method, so a planting cannot record one.`);
  }
  return first;
}

export interface PlantingColumns {
  readonly cultivar: string | null;
  readonly quantity: number;
  readonly propagation_method: PropagationMethod;
  readonly source: PlantingSource;
  readonly raised_under_cover: boolean | null;
  readonly started_at: string | null;
  readonly current_stage_key: StageKey;
  readonly stage_entered_at: string;
  readonly planting_year_index: PositiveInt;
  readonly status: PlantingStatus;
  readonly last_watered_on: string | null;
  readonly hardening_off_days_done: number;
  readonly last_hardened_off_on: string | null;
}

// Noon UTC is inside the same calendar day everywhere between UTC-11 and UTC+12, and midnight is not.
const MIDDAY_UTC = 'T12:00:00Z';

export function instantFor(day: CalendarDay): string {
  return `${day}${MIDDAY_UTC}`;
}

export function plantingColumns(planting: Planting, record: CropRecord): PlantingColumns {
  return {
    cultivar: planting.cultivar ?? null,
    quantity: planting.quantity,
    propagation_method: propagationMethodFor(planting, record),
    source: planting.source,
    raised_under_cover: planting.raised_under_cover ?? null,
    started_at: planting.started_on === undefined ? null : instantFor(planting.started_on),
    current_stage_key: planting.current_stage_key,
    stage_entered_at: instantFor(planting.stage_entered_on),
    planting_year_index: planting.planting_year_index,
    status: planting.status,
    last_watered_on: planting.last_watered_on ?? null,
    hardening_off_days_done: planting.hardening_off_days_done,
    last_hardened_off_on: planting.last_hardened_off_on ?? null,
  };
}

export interface LocationColumns {
  readonly label: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly country: string;
  readonly admin1: string | null;
  readonly source: LocationSource;
}

export function locationColumns(space: GardenSpace): LocationColumns {
  return {
    label: space.location.label,
    latitude: space.location.latitude,
    longitude: space.location.longitude,
    timezone: space.location.timezone,
    country: space.location.country,
    admin1: space.location.admin1 ?? null,
    source: space.location.source,
  };
}

export interface SpaceColumns {
  readonly name: string;
  readonly exposure: Exposure;
  readonly placement: SpacePlacement;
  readonly purpose: SpacePurpose | null;
  readonly aspect_degrees: number | null;
  readonly has_window: boolean | null;
  readonly sun_hours_estimate: number | null;
  readonly shade_level: ShadeLevel;
  readonly grow_light: GrowLight;
}

function nullWhereAbsent<T>(value: T | undefined): T | null {
  return value ?? null;
}

export function spaceColumns(space: GardenSpace): SpaceColumns {
  return {
    name: space.name,
    exposure: space.exposure,
    placement: space.placement,
    purpose: nullWhereAbsent(space.purpose),
    aspect_degrees: nullWhereAbsent(space.aspect_degrees),
    has_window: nullWhereAbsent(space.has_window),
    sun_hours_estimate: nullWhereAbsent(space.sun_hours_estimate),
    shade_level: space.shade_level,
    grow_light: space.grow_light,
  };
}

export interface NewContainer extends ContainerColumns {
  readonly key: string;
}

export interface NewSpaceColumns extends SpaceColumns {
  readonly key: string;
}

export interface NewPlanting extends PlantingColumns {
  readonly key: string;
  readonly container_key: string;
  readonly crop_slug: string;
}

export interface NewSpaceContents {
  readonly space: NewSpaceColumns;
  readonly greenhouse: GreenhouseColumns | null;
  readonly containers: readonly NewContainer[];
  readonly plantings: readonly NewPlanting[];
}

export interface NewGarden extends NewSpaceContents {
  readonly climate_cell: ClimateCellColumns;
  readonly location: LocationColumns;
  readonly time_investment: TimeInvestment | null;
}

export interface NewSpace extends NewSpaceContents {
  readonly location_id: string;
}

export interface MintedGarden {
  readonly space: string;
  readonly location?: string | undefined;
  readonly containers: Readonly<Record<string, string>>;
  readonly plantings?: Readonly<Record<string, string>> | undefined;
}

export interface NewGardenInput {
  readonly space: GardenSpace;
  readonly cell: ClimateCell;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly timeInvestment?: TimeInvestment;
}

function spaceContents(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
): NewSpaceContents {
  return {
    space: { key: space.id, ...spaceColumns(space) },
    greenhouse: space.greenhouse === undefined ? null : greenhouseColumns(space.greenhouse),
    containers: space.containers.map((container) => ({
      key: container.id,
      ...containerColumns(container),
    })),
    plantings: space.plantings.map((planting) => ({
      key: planting.id,
      container_key: planting.container_id,
      crop_slug: planting.crop_slug,
      ...plantingColumns(planting, recordFor(planting, crops)),
    })),
  };
}

export function newGarden(input: NewGardenInput): NewGarden {
  const { space, cell, crops } = input;
  return {
    time_investment: input.timeInvestment ?? null,
    climate_cell: climateCellColumns(cell),
    location: locationColumns(space),
    ...spaceContents(space, crops),
  };
}

export interface NewSpaceInput {
  readonly location_id: string;
  readonly space: GardenSpace;
  readonly crops: ReadonlyMap<string, CropRecord>;
}

export function newSpace(input: NewSpaceInput): NewSpace {
  return {
    location_id: input.location_id,
    ...spaceContents(input.space, input.crops),
  };
}

function recordFor(planting: Planting, crops: ReadonlyMap<string, CropRecord>): CropRecord {
  const record = crops.get(planting.crop_slug);
  if (record === undefined) {
    throw new Error(`Planting ${planting.id} names ${planting.crop_slug}, which has no record.`);
  }
  return record;
}

export interface NewPlantingInSpace extends PlantingColumns {
  readonly key: string;
  readonly garden_space_id: string;
  readonly container_id: string;
  readonly crop_slug: string;
}

export interface NewPlantingInput {
  readonly garden_space_id: string;
  readonly container_id: string;
  readonly planting: Planting;
  readonly record: CropRecord;
}

export function newPlanting(input: NewPlantingInput): NewPlantingInSpace {
  return {
    key: input.planting.id,
    garden_space_id: input.garden_space_id,
    container_id: input.container_id,
    crop_slug: input.planting.crop_slug,
    ...plantingColumns(input.planting, input.record),
  };
}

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
  shade_up_until: z.string().nullable(),
  empty_handed_pickings: z.number().int(),
  still_picking_said_on: z.string().nullable(),
  ended_at: z.string().nullable(),
  ending_said: z.boolean(),
  ended_on: z.string().nullable(),
  last_clear_night: z.string().nullable(),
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
  source_note: z.string().min(1),
  computed_at: z.string().min(1),
});

export const storedProfileRowSchema = z.object({
  time_investment_amount: positiveIntSchema,
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});

export type StoredSpaceRow = z.infer<typeof storedSpaceRowSchema>;

export type StoredGreenhouseRow = z.infer<typeof storedGreenhouseRowSchema>;

export type StoredCellRow = z.infer<typeof storedCellRowSchema>;

const ISO_DATE_LENGTH = 10;

function dayOf(instant: string): string {
  return new Date(instant).toISOString().slice(0, ISO_DATE_LENGTH);
}

function optional<TValue>(key: string, value: TValue | null): Record<string, TValue> {
  return value === null ? {} : { [key]: value };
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
    ...optional('shade_up_until', row.shade_up_until),
    ...optional('still_picking_said_on', row.still_picking_said_on),
    ...optional('ended_on', row.ended_on),
    ...optional('last_clear_night', row.last_clear_night),
    ...optional(
      'ended_said_on',
      row.ending_said && row.ended_at !== null ? dayOf(row.ended_at) : null,
    ),
    supply_marks: row.planting_supply_marks.map((held) => ({
      supply: held.supply,
      mark: held.mark,
    })),
    jobs_done: row.planting_jobs_done.map((held) => ({
      template_id: held.template_id,
      on: held.done_on,
    })),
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
    ...(greenhouse === null ? {} : { greenhouse: greenhouseFrom(greenhouse) }),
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
    source_note: row.source_note,
    computed_at: row.computed_at,
    ...optional('derived_hardiness_zone', row.derived_hardiness_zone),
  });
}
