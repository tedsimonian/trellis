import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  ClimateCell,
  Container,
  GardenSpace,
  Planting,
  PropagationMethod,
} from '@trellis/domain';

/**
 * A committed garden fixture, as the columns the schema declares.
 *
 * Pure, so the two derivations below can be tested without a project to write
 * to. Both are derivations rather than choices: every value here is read off
 * the fixture or off the curated crop record it names, and nothing is filled in
 * with a plausible default.
 */

/** The columns of one `climate_cells` row. */
export interface ClimateCellColumns {
  readonly cell_key: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly hardiness_zone: string;
  readonly zone_source: string;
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

/**
 * The measured cell, as its row.
 *
 * The measurement and not the guarded reading: `climate_cells` records what the
 * archive said, and the terrain guard runs where a cell is read rather than
 * where it is stored. Storing the guarded figures would make the guard run
 * twice on the same cell.
 *
 * @param cell - The cell as `data/climate` holds it.
 * @returns The row.
 */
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

/** The columns of one `containers` row, without the space it belongs to. */
export interface ContainerColumns {
  readonly kind: string;
  readonly label: string;
  readonly depth_cm: number;
  readonly volume_l: number | null;
  readonly growing_medium: string | null;
  readonly quantity: number;
}

/**
 * One container, as its row.
 *
 * @param container - The container the fixture declares.
 * @returns The row.
 */
export function containerColumns(container: Container): ContainerColumns {
  return {
    kind: container.kind,
    label: container.label,
    depth_cm: container.depth_cm,
    volume_l: container.volume_l ?? null,
    growing_medium: container.growing_medium ?? null,
    quantity: container.quantity,
  };
}

/**
 * The propagation method a planting was started by.
 *
 * `plantings.propagation_method` is required by the schema and a space fixture
 * does not carry it, so it is derived from the two things that do describe how
 * this planting began: the planting's own `source`, and the methods the curated
 * crop record says the crop supports.
 *
 * A bought plant is `seedling_purchase` whatever the record lists, because the
 * planting says somebody else raised it. A sown one takes the record's own
 * first listed method, which is the crop's usual way of being started and the
 * only claim the curated data actually makes. Nothing in the task engine reads
 * this column; the stage spine is what decides whether a planting is under
 * cover.
 *
 * @param planting - The planting the fixture declares.
 * @param record - The curated record for the crop it names.
 * @returns The method to record.
 * @throws {Error} When the record lists no method at all, which is a record
 *   that would not have passed the curation linter.
 */
export function propagationMethodFor(planting: Planting, record: CropRecord): PropagationMethod {
  if (planting.source === 'seedling') return 'seedling_purchase';
  const [first] = record.sowing.propagation_methods;
  if (first === undefined) {
    throw new Error(`${record.slug} lists no propagation method, so a planting cannot record one.`);
  }
  return first;
}

/** The columns of one `plantings` row, without the space and container it belongs to. */
export interface PlantingColumns {
  readonly crop_version: number;
  readonly cultivar: string | null;
  readonly quantity: number;
  readonly propagation_method: PropagationMethod;
  readonly source: string;
  readonly started_at: string | null;
  readonly current_stage_key: string;
  readonly stage_entered_at: string;
  readonly planting_year_index: number;
  readonly status: string;
}

/**
 * A calendar day in a garden's own timezone, as the instant the column holds.
 *
 * Noon rather than midnight. The column is a `timestamptz` and the reader turns
 * it back into a calendar day in the garden's timezone, so an instant at the
 * very edge of the day would come back as the day before or the day after
 * wherever the offset is not a whole day away from UTC. Noon UTC is inside the
 * same calendar day everywhere between UTC-11 and UTC+12.
 */
const MIDDAY_UTC = 'T12:00:00Z';

/** Turns a fixture's calendar day into the instant its column holds. */
function instantFor(day: string): string {
  return `${day}${MIDDAY_UTC}`;
}

/**
 * One planting, as its row.
 *
 * @param planting - The planting the fixture declares.
 * @param record - The curated record for the crop it names.
 * @param publishedVersion - The version of that crop the project has published.
 * @returns The row.
 */
export function plantingColumns(
  planting: Planting,
  record: CropRecord,
  publishedVersion: number,
): PlantingColumns {
  return {
    crop_version: publishedVersion,
    cultivar: planting.cultivar ?? null,
    quantity: planting.quantity,
    propagation_method: propagationMethodFor(planting, record),
    source: planting.source,
    started_at: planting.started_on === undefined ? null : instantFor(planting.started_on),
    current_stage_key: planting.current_stage_key,
    stage_entered_at: instantFor(planting.stage_entered_on),
    planting_year_index: planting.planting_year_index,
    status: planting.status,
  };
}

/** The columns of one `locations` row, without the profile that owns it. */
export interface LocationColumns {
  readonly label: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly country: string;
  readonly admin1: string | null;
  readonly source: string;
  readonly climate_cell_key: string;
}

/**
 * The garden's place, as its row.
 *
 * @param space - The garden the fixture declares.
 * @param cellKey - The climate cell that coordinate rounds onto.
 * @returns The row.
 */
export function locationColumns(space: GardenSpace, cellKey: string): LocationColumns {
  return {
    label: space.location.label,
    latitude: space.location.latitude,
    longitude: space.location.longitude,
    timezone: space.location.timezone,
    country: space.location.country,
    admin1: space.location.admin1 ?? null,
    source: space.location.source,
    climate_cell_key: cellKey,
  };
}

/** The columns of one `garden_spaces` row, without the profile and location. */
export interface SpaceColumns {
  readonly name: string;
  readonly exposure: string;
  readonly placement: string;
  readonly purpose: string | null;
  readonly aspect_degrees: number | null;
  readonly sun_hours_estimate: number;
  readonly shade_level: string;
  readonly grow_light: string;
}

/**
 * The garden space itself, as its row.
 *
 * @param space - The garden the fixture declares.
 * @returns The row.
 */
export function spaceColumns(space: GardenSpace): SpaceColumns {
  return {
    name: space.name,
    exposure: space.exposure,
    placement: space.placement,
    purpose: space.purpose ?? null,
    aspect_degrees: space.aspect_degrees ?? null,
    sun_hours_estimate: space.sun_hours_estimate,
    shade_level: space.shade_level,
    grow_light: space.grow_light,
  };
}
