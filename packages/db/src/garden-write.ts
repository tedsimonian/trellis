import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  ClimateCell,
  Container,
  ContainerDepthBand,
  ContainerKind,
  ContainerLengthBand,
  ContainerMaterial,
  ContainerType,
  Exposure,
  GardenSpace,
  GreenhouseHeating,
  GreenhouseProfile,
  GreenhouseShading,
  GreenhouseStructure,
  GreenhouseThermometer,
  GreenhouseVentilation,
  GrowingMedium,
  GrowLight,
  LocationSource,
  Planting,
  PlantingSource,
  PlantingStatus,
  PositiveInt,
  PropagationMethod,
  ShadeLevel,
  SpacePlacement,
  SpacePurpose,
  StageKey,
  TimeInvestment,
  ZoneSource,
} from '@trellis/domain';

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
  readonly warm_nights_doy: number | null;
  readonly warm_soil_doy: number | null;
  readonly warm_soil_never: boolean | null;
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
    warm_nights_doy: cell.warm_nights_day_of_year,
    warm_soil_doy: cell.warm_soil_day_of_year,
    warm_soil_never: cell.warm_soil_never,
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
  readonly hardening_run_days: number | null;
  readonly hardening_hours_shown: number | null;
}

const MIDDAY_UTC = 'T12:00:00Z';

/**
 * Places a calendar day at noon UTC, because noon falls inside that same day everywhere from UTC-11 to UTC+12 and midnight does not.
 */
export function instantFor(day: CalendarDay): string {
  return `${day}${MIDDAY_UTC}`;
}

function sowingColumns(planting: Planting, record: CropRecord) {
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
  };
}

function hardeningRunColumns(planting: Planting) {
  return {
    hardening_run_days: planting.hardening_run_days ?? null,
    hardening_hours_shown: planting.hardening_hours_shown ?? null,
  };
}

function progressColumns(planting: Planting) {
  return {
    status: planting.status,
    last_watered_on: planting.last_watered_on ?? null,
    hardening_off_days_done: planting.hardening_off_days_done,
    last_hardened_off_on: planting.last_hardened_off_on ?? null,
    ...hardeningRunColumns(planting),
  };
}

export function plantingColumns(planting: Planting, record: CropRecord): PlantingColumns {
  return { ...sowingColumns(planting, record), ...progressColumns(planting) };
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
