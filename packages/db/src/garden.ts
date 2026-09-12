import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  climateCellSchema,
  gardenSpaceSchema,
  timePeriodSchema,
  timeUnitSchema,
  type ClimateCell,
  type Container,
  type GardenSpace,
  type GreenhouseProfile,
  type Planting,
  type PropagationMethod,
  type TimeInvestment,
} from '@trellis/domain';
import { z } from 'zod';

/**
 * A garden, as the columns the schema declares.
 *
 * One description of one write, and two callers make it. `tools/dev-garden`
 * loads a committed fixture into the project its environment file names, which
 * since 2 September 2026 is the one database under either name, with the secret
 * key, and the phone hands `create_garden` the same shapes as one JSON document
 * at the end of onboarding. Two mappings would eventually disagree about a
 * column, and the disagreement would surface as a garden the engine cannot plan
 * for rather than as a failure anybody could read.
 *
 * Pure, so every derivation here is tested without a project to write to. Both
 * derivations are derivations rather than choices: every value is read off the
 * garden or off the curated crop record it names, and nothing is filled in with
 * a plausible default.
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
 * @param cell - The cell as `data/climate` holds it, or as the phone derived it.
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

/**
 * The columns of one `containers` row, without the space it belongs to.
 *
 * Each of the three sizes is a figure and, beside it, the band the gardener
 * pressed to give it. The figure is derived from the band, so a row carrying
 * only the figure is a row nothing can correct when the derivation moves; see
 * `container-size.ts` in `@trellis/domain`.
 */
export interface ContainerColumns {
  readonly kind: string;
  readonly label: string;
  readonly depth_cm: number;
  /** Null where the figure beside it is what somebody stated; see `containerSchema`. */
  readonly depth_band: string | null;
  /** Null where nobody was asked, which a pot never is; see `containerSchema`. */
  readonly length_cm: number | null;
  readonly length_band: string | null;
  readonly width_cm: number | null;
  readonly width_band: string | null;
  readonly volume_l: number | null;
  readonly growing_medium: string | null;
  /** Null where nobody has said, which is what the engine reads as "not filled". */
  readonly already_filled: boolean | null;
  readonly quantity: number;
}

/**
 * One container, as its row.
 *
 * @param container - The container the garden declares.
 * @returns The row.
 */
export function containerColumns(container: Container): ContainerColumns {
  return {
    kind: container.kind,
    label: container.label,
    depth_cm: container.depth_cm,
    depth_band: container.depth_band ?? null,
    length_cm: container.length_cm ?? null,
    length_band: container.length_band ?? null,
    width_cm: container.width_cm ?? null,
    width_band: container.width_band ?? null,
    volume_l: container.volume_l ?? null,
    growing_medium: container.growing_medium ?? null,
    already_filled: container.already_filled ?? null,
    quantity: container.quantity,
  };
}

/** The columns of one `greenhouse_profiles` row, without the space it belongs to. */
export interface GreenhouseColumns {
  readonly structure: string;
  readonly heating: string;
  readonly heater_set_point_c: number | null;
  readonly ventilation: string;
  readonly shading: string;
  readonly thermometer: string;
  readonly glazing_layers: number | null;
  readonly floor_area_m2: number | null;
}

/**
 * The greenhouse profile, as its row.
 *
 * A greenhouse space without one is a space the engine refuses to assemble:
 * `gardenSpaceSchema` states that a greenhouse must carry a profile, because
 * without one nothing can tell whether a frost offset applies.
 *
 * @param greenhouse - The profile the garden declares.
 * @returns The row.
 */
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

/**
 * The propagation method a planting was started by.
 *
 * `plantings.propagation_method` is required by the schema and neither a space
 * fixture nor the onboarding answers carry it, so it is derived from the two
 * things that do describe how this planting began: the planting's own `source`,
 * and the methods the curated crop record says the crop supports.
 *
 * A bought plant is `seedling_purchase` whatever the record lists, because the
 * planting says somebody else raised it. A sown one takes the record's own
 * first listed method, which is the crop's usual way of being started and the
 * only claim the curated data actually makes. Nothing in the task engine reads
 * this column; the stage spine is what decides whether a planting is under
 * cover.
 *
 * @param planting - The planting the garden declares.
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

/**
 * The columns of one `plantings` row, without the space, container and crop it
 * belongs to.
 *
 * `crop_version` is absent for the same reason `crop_id` is: both are read off
 * the `crops` row the project has published, and which version that is depends
 * on the project being written to rather than on the garden.
 */
export interface PlantingColumns {
  readonly cultivar: string | null;
  readonly quantity: number;
  readonly propagation_method: PropagationMethod;
  readonly source: string;
  /**
   * Where the gardener's own seed went, or null where nobody has said.
   *
   * The one column on this table that is a fact about this planting rather than
   * about the crop behind it, which is why `propagation_method` above cannot
   * stand in for it: that one is derived from the record and says the same thing
   * about every planting of a crop. Null is the answer for a planting created
   * before the field existed and for a crop that can be started either way, and
   * the task engine falls back to the crop record for one; see
   * `0024_how_a_planting_was_started.sql`.
   */
  readonly raised_under_cover: boolean | null;
  readonly started_at: string | null;
  readonly current_stage_key: string;
  readonly stage_entered_at: string;
  readonly planting_year_index: number;
  readonly status: string;
  /**
   * The day this planting was last watered, or null where nobody has said.
   *
   * A calendar day rather than an instant, because the column is a `date`: both
   * watering rules count from a garden day, so there is no instant here for a
   * timezone to move. The same is true of the day beside it below.
   */
  readonly last_watered_on: string | null;
  /** How many days of the hardening-off run the gardener has confirmed. */
  readonly hardening_off_days_done: number;
  /** The day the most recent of them was confirmed, or null where none has been. */
  readonly last_hardened_off_on: string | null;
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

/**
 * Turns a garden's calendar day into the instant its column holds.
 *
 * Exported because a planting's dates are written by more than the builder
 * below. `set_planting_sown` takes the day a seed went into the ground and
 * stamps both of them, and a second spelling of noon UTC in the app would be a
 * second rule to keep in step with `dayOf`, which is its exact inverse.
 *
 * @param day - The calendar day, as `YYYY-MM-DD`.
 * @returns The instant, as the column holds it.
 */
export function instantFor(day: string): string {
  return `${day}${MIDDAY_UTC}`;
}

/**
 * One planting, as its row.
 *
 * @param planting - The planting the garden declares.
 * @param record - The curated record for the crop it names.
 * @returns The row.
 */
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

/**
 * The columns of one `locations` row, without the profile that owns it and
 * without the cell it sits in.
 *
 * `climate_cell_key` is absent because the two writers fill it from the same
 * cell they wrote a moment earlier, and a key carried separately is a key that
 * can disagree with the cell it names.
 */
export interface LocationColumns {
  readonly label: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly timezone: string;
  readonly country: string;
  readonly admin1: string | null;
  readonly source: string;
}

/**
 * The garden's place, as its row.
 *
 * @param space - The garden the answers or the fixture declare.
 * @returns The row.
 */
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

/** The columns of one `garden_spaces` row, without the profile and location. */
export interface SpaceColumns {
  readonly name: string;
  readonly exposure: string;
  readonly placement: string;
  readonly purpose: string | null;
  readonly aspect_degrees: number | null;
  readonly sun_hours_estimate: number | null;
  readonly shade_level: string;
  readonly grow_light: string;
}

/**
 * The garden space itself, as its row.
 *
 * @param space - The garden the answers or the fixture declare.
 * @returns The row.
 */
export function spaceColumns(space: GardenSpace): SpaceColumns {
  return {
    name: space.name,
    exposure: space.exposure,
    placement: space.placement,
    purpose: space.purpose ?? null,
    aspect_degrees: space.aspect_degrees ?? null,
    sun_hours_estimate: space.sun_hours_estimate ?? null,
    shade_level: space.shade_level,
    grow_light: space.grow_light,
  };
}

/**
 * One container of a new garden, carrying the name its plantings call it by.
 *
 * The key is the container's own identity in the garden the phone built, and it
 * is never stored: Postgres mints the identity every row keeps. It exists so a
 * planting can name the container it sits in inside one document, before either
 * of them has a database identity at all.
 */
export interface NewContainer extends ContainerColumns {
  readonly key: string;
}

/** One planting of a new garden, naming its container and its crop. */
export interface NewPlanting extends PlantingColumns {
  /**
   * The planting's own identity in the garden the phone built, never stored.
   *
   * The same thing a container's `key` is and it exists for the same reason:
   * the row has no database identity until the call returns, so this is the
   * name the answer hands its identity back under. Without it a count could be
   * changed on no plant at all; see `0022_changing_a_bed_and_its_plants.sql`.
   */
  readonly key: string;
  /** The `key` of the container in the same document. */
  readonly container_key: string;
  /** The crop the planting names, which the function resolves to a published row. */
  readonly crop_slug: string;
}

/**
 * One space, its greenhouse profile, its containers and its plantings.
 *
 * The part of a garden that a bed added afterwards is all of. Described once
 * and carried by both documents below, because `0021_add_space.sql` writes
 * those four tables from one function and describing their columns twice here
 * would put back the drift that split is for.
 */
export interface NewSpaceContents {
  readonly space: SpaceColumns;
  /** Null on every space that is not a greenhouse, which is what the schema requires. */
  readonly greenhouse: GreenhouseColumns | null;
  readonly containers: readonly NewContainer[];
  readonly plantings: readonly NewPlanting[];
}

/**
 * A whole new garden, as one document.
 *
 * The argument `create_garden` takes. One document rather than six calls,
 * because a garden written in pieces can be written in half: a phone that loses
 * signal between the space and its plantings would leave the engine planning
 * for an empty bed, and there is no second call to tidy it up. One function
 * call is one transaction, so the garden either arrives or does not.
 */
export interface NewGarden extends NewSpaceContents {
  readonly climate_cell: ClimateCellColumns;
  readonly location: LocationColumns;
  /**
   * How much time the gardener said they would give, or null where nobody asked.
   *
   * The one field of this document that is not about the garden. It lands on
   * the three `profiles.time_investment_*` columns, which is where the schema
   * says it belongs, and it travels with the garden because it is the answer
   * the plan beside those rows was built against: writing it separately would
   * let a garden reach the database carrying a week that did not.
   *
   * All three parts or none of them. `create_garden` refuses a part-stated
   * investment by name rather than filling the rest in, so one field carrying
   * the whole answer is what makes that refusable at all.
   *
   * `create_garden` still takes a `time_budget` beside this and nothing here
   * sends one: a band is what a build already in a gardener's hand sends, and
   * the function keeps reading it for exactly those. What this repository
   * writes is the free figure, because that is the answer the gardener gave.
   *
   * Null leaves whatever the profile already holds. The columns have defaults
   * and a gardener may have answered before, so a caller with nothing to say
   * says nothing rather than overwriting an answer with a guess.
   */
  readonly time_investment: TimeInvestment | null;
}

/**
 * One space for a place that already exists, as one document.
 *
 * The argument `add_space` takes. It is the same four tables a garden document
 * describes below the location, addressed differently: a garden mints its own
 * place and this names the place the database already holds, by the identity it
 * minted for it.
 *
 * The place is named here rather than in a parameter of its own for the reason
 * `add_planting` names its space inside its document: `location_id` is a column
 * of `garden_spaces` that no document maps, so the function reads it by name
 * and checks it rather than letting it through a `jsonb_to_record` column list.
 */
export interface NewSpace extends NewSpaceContents {
  /** The place it joins, which the function checks the caller owns. */
  readonly location_id: string;
}

/**
 * The identities a garden write minted, as it hands them back.
 *
 * A garden is six rows across five tables and the phone that built it holds
 * none of their identifiers: it keys its own copy on identifiers it minted
 * itself, before the call. Three of those rows are what a later write needs.
 * `add_planting` takes a space and a container, so a garden whose identities
 * were thrown away is a garden nothing can be added to, which is what the phone
 * was left with until `0019_garden_identities.sql`. `add_space` takes a place,
 * so a garden whose place was thrown away is a garden that mints a second one
 * every time a bed is added to it.
 *
 * The containers and the plantings are keyed by the `key` the caller's own
 * document gave each one, so reading either map needs nothing the caller did
 * not send. Those keys are still never stored; they last one call.
 */
export interface MintedGarden {
  /** The `garden_spaces` row it wrote. */
  readonly space: string;
  /**
   * The `locations` row the space sits in, or absent where nothing named it.
   *
   * Absent is a ledger entry written before the place travelled, or one written
   * against a project that has not had `0021_add_space.sql` applied yet. Both
   * mean the same thing to a caller: this handset cannot name the garden's
   * place, so a bed added to it is written with a place of its own rather than
   * attached to one that might not be there.
   */
  readonly location?: string | undefined;
  /** Each `containers` row it wrote, under the `key` the document gave it. */
  readonly containers: Readonly<Record<string, string>>;
  /**
   * Each `plantings` row it wrote, under the `key` the document gave it, or
   * absent where nothing named them.
   *
   * Absent is a ledger entry written before the plantings travelled, one
   * written against a project that has not had
   * `0022_changing_a_bed_and_its_plants.sql` applied yet, or a space recognised
   * by `apps/app/src/garden/link-space.ts` rather than written. All three mean
   * the same thing to a caller: this handset cannot name the plants in that
   * bed, so a count changed on one of them stays on the handset.
   */
  readonly plantings?: Readonly<Record<string, string>> | undefined;
}

/** Everything one new garden is built from. */
export interface NewGardenInput {
  readonly space: GardenSpace;
  /** The measured cell for its coordinate, before the terrain guard. */
  readonly cell: ClimateCell;
  /** The curated record behind every crop the space plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
  /** What the gardener said they would give, or absent where nobody asked. */
  readonly timeInvestment?: TimeInvestment;
}

/**
 * The space, its greenhouse profile, its containers and its plantings.
 *
 * One derivation, carried by both documents, because one function writes those
 * four tables. See `NewSpaceContents`.
 *
 * @param space - The garden the answers or the fixture declare.
 * @param crops - The curated record behind every crop it plants, keyed by slug.
 * @returns The four parts.
 * @throws {Error} When the space plants a crop no record was supplied for,
 *   which is a caller that read its catalogue wrong rather than anything a
 *   gardener can cause.
 */
function spaceContents(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
): NewSpaceContents {
  return {
    space: spaceColumns(space),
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

/**
 * A garden, as the one document `create_garden` writes it from.
 *
 * @param input - The garden, its measured cell and the crops it plants.
 * @returns The document.
 * @throws {Error} When the garden plants a crop no record was supplied for.
 */
export function newGarden(input: NewGardenInput): NewGarden {
  const { space, cell, crops } = input;
  return {
    time_investment: input.timeInvestment ?? null,
    climate_cell: climateCellColumns(cell),
    location: locationColumns(space),
    ...spaceContents(space, crops),
  };
}

/** Everything one new space is built from. */
export interface NewSpaceInput {
  /** The place it joins, which the account already holds. */
  readonly location_id: string;
  readonly space: GardenSpace;
  /** The curated record behind every crop the space plants, keyed by slug. */
  readonly crops: ReadonlyMap<string, CropRecord>;
}

/**
 * A space, as the one document `add_space` writes it from.
 *
 * No climate cell and no place of its own, because the place it names already
 * carries both. That is also why a handset holding no measurement can still
 * hand over a bed: there is nothing left for it to measure.
 *
 * @param input - The place, the space and the crops it plants.
 * @returns The document.
 * @throws {Error} When the space plants a crop no record was supplied for.
 */
export function newSpace(input: NewSpaceInput): NewSpace {
  return {
    location_id: input.location_id,
    ...spaceContents(input.space, input.crops),
  };
}

/** The curated record behind one planting, refusing a garden that names none. */
function recordFor(planting: Planting, crops: ReadonlyMap<string, CropRecord>): CropRecord {
  const record = crops.get(planting.crop_slug);
  if (record === undefined) {
    throw new Error(`Planting ${planting.id} names ${planting.crop_slug}, which has no record.`);
  }
  return record;
}

/**
 * One planting for a space that already exists, as one document.
 *
 * The argument `add_planting` takes. It is the same planting columns the
 * garden document carries, addressed differently: a garden names its container
 * by a key inside its own document because neither row exists yet, and this
 * names the two rows it is going into by the identities the database already
 * minted for them.
 *
 * `crop_slug` stays a slug here for the reason it is one there. Which `crops`
 * row a slug means, and which version of it this project has published, are
 * both facts about the project being written to rather than about the garden.
 */
export interface NewPlantingInSpace extends PlantingColumns {
  /** The space it goes into, which the function checks the caller owns. */
  readonly garden_space_id: string;
  /** The container it stands in, which the function checks is in that space. */
  readonly container_id: string;
  /** The crop it names, which the function resolves to a published row. */
  readonly crop_slug: string;
}

/** Everything one new planting is built from. */
export interface NewPlantingInput {
  readonly garden_space_id: string;
  readonly container_id: string;
  readonly planting: Planting;
  /** The curated record behind the crop it names. */
  readonly record: CropRecord;
}

/**
 * A planting, as the one document `add_planting` writes it from.
 *
 * @param input - The two rows it goes into, the planting, and its crop record.
 * @returns The document.
 */
export function newPlanting(input: NewPlantingInput): NewPlantingInSpace {
  return {
    garden_space_id: input.garden_space_id,
    container_id: input.container_id,
    crop_slug: input.planting.crop_slug,
    ...plantingColumns(input.planting, input.record),
  };
}

// ---------------------------------------------------------------------------
// Reading a garden back.
// ---------------------------------------------------------------------------

/**
 * The other direction, and it is here rather than in a file of its own so that
 * each reader sits beside the writer it inverts.
 *
 * A garden written by a phone and read back by the same phone has to arrive as
 * the same garden. Two files describing one set of columns would drift, and the
 * drift would surface as a garden that came back subtly wrong rather than as
 * anything a test in either file could see. `garden.test.ts` round-trips one.
 *
 * `apps/engine/src/read/space.ts` reads the same tables and is deliberately not
 * this. It reads with the engine's own role rather than the gardener's, and it
 * turns the two planting timestamps into calendar days in the garden's own
 * timezone with `Intl`, which Hermes does not ship on every platform. The two agree on the
 * day because of the convention `MIDDAY_UTC` above states: a planting's day is
 * stamped at noon UTC, so the UTC date of the instant is the day that was
 * written, everywhere.
 *
 * Every schema here is deliberately loose about the closed vocabularies. A
 * column typed as a Postgres enum can only hold one of its values, and
 * `gardenSpaceSchema` checks all of them at the end, so restating each one here
 * would be a second copy of the enumeration catalogue to keep in step.
 */

/** One `containers` row, as a read hands it back. */
export const heldContainerSchema = z.object({
  id: z.string().min(1),
  kind: z.string().min(1),
  label: z.string(),
  depth_cm: z.number(),
  /**
   * The band that depth was answered as, or null where the figure is the answer.
   *
   * Read back for the reason the figure is: it is what the gardener said, the
   * figure is derived from it, and a garden that came back without it would come
   * back claiming every one of its containers had been measured rather than
   * described. See `0056_what_the_gardener_said_about_a_container.sql`.
   */
  depth_band: z.string().nullable(),
  /** Null on every container described before 24 August 2026, and on every pot. */
  length_cm: z.number().nullable(),
  length_band: z.string().nullable(),
  width_cm: z.number().nullable(),
  width_band: z.string().nullable(),
  volume_l: z.number().nullable(),
  growing_medium: z.string().nullable(),
  /** Null on every container written before the column existed, which is an answer. */
  already_filled: z.boolean().nullable(),
  /**
   * The day the gardener rested this container, or null while they tend it.
   *
   * Read back for the reason the bed's own day is: nothing standing in a resting
   * container is planned for, so a garden that came back without it would start
   * handing out work for a container the gardener put down. See
   * `0044_resting_one_container_and_coming_back.sql`.
   */
  resting_since: z.string().nullable(),
  quantity: z.number().int(),
  /**
   * When the gardener took this container out, or null while they still have it.
   *
   * Read rather than filtered away in the query, because what a gardener still
   * has is a decision and every decision in this app is testable without a
   * network behind it. `garden/restore.ts` is the one reader; see
   * `0037_before_something_is_gone.sql`.
   */
  archived_at: z.string().nullable(),
});

/** One `plantings` row, with the slug of the crop it names. */
export const heldPlantingSchema = z.object({
  id: z.string().min(1),
  container_id: z.string().min(1),
  cultivar: z.string().nullable(),
  quantity: z.number().int(),
  source: z.string().min(1),
  status: z.string().min(1),
  current_stage_key: z.string().min(1),
  stage_entered_at: z.string().min(1),
  started_at: z.string().nullable(),
  planting_year_index: z.number().int(),
  /** Null on every planting written before the column existed, which is an answer. */
  raised_under_cover: z.boolean().nullable(),
  /**
   * The day this plant was last watered, or null where it never has been.
   *
   * A `date` column, so it comes back as the `YYYY-MM-DD` the domain already
   * states and nothing here converts it. The two planting timestamps above are
   * `timestamptz` and do need `dayOf`; see `0031_what_the_gardener_did_on_the_day.sql`.
   */
  last_watered_on: z.string().nullable(),
  /** How many days of the hardening-off run the gardener has confirmed. */
  hardening_off_days_done: z.number().int(),
  /** The day the most recent of them was confirmed, or null where none has been. */
  last_hardened_off_on: z.string().nullable(),
  /**
   * The last day the shade over this plant is standing, or null where none is.
   *
   * An until rather than an on, and the one date on a planting that is
   * deliberately in the future. `ruleHeatProtect` reads it across every plant of
   * one crop in one container and stays silent while today is inside it; see
   * `0032_what_the_shade_is_standing_until.sql`.
   */
  shade_up_until: z.string().nullable(),
  /**
   * How many picking jobs in a row the gardener answered *I did not*.
   *
   * A run of them is one of the two triggers for asking whether the crop is
   * finished, and the count is what a scheduled pass reads: the answer log is a
   * fact about a device and `GenerationContext` carries none. Nought on every
   * plant nobody has been out for empty handed; see
   * `0038_when_a_crop_is_finished.sql`.
   */
  empty_handed_pickings: z.number().int(),
  /**
   * The day the gardener last said there was more to come, or null where they
   * never have.
   *
   * A `date` column, so it comes back as the `YYYY-MM-DD` the domain states.
   */
  still_picking_said_on: z.string().nullable(),
  /**
   * The embedded `planting_supply_marks` rows, which PostgREST hands over as an
   * array.
   *
   * What the gardener has said about already owning each kind of supply for this
   * plant. Absent on a plant nobody has said anything about, which is every
   * plant until they mark one off or answer the job asking them to get it, so
   * the array is empty rather than the field being missing.
   */
  planting_supply_marks: z
    .array(z.object({ supply: z.string().min(1), mark: z.string().min(1) }))
    .default([]),
  /**
   * The embedded `planting_jobs_done` rows, which PostgREST hands over as an
   * array.
   *
   * The jobs that only ever happen once to this plant and are finished. Absent
   * on a plant nothing has been done to, which is every plant until the gardener
   * answers one of them, so the array is empty rather than the field being
   * missing.
   *
   * `done_on` is a `date` column and comes back as `YYYY-MM-DD`, which is the
   * shape the domain's own `on` already is, so nothing here converts it. The two
   * planting timestamps beside it are `timestamptz` and do need `dayOf`.
   */
  planting_jobs_done: z
    .array(z.object({ template_id: z.string().min(1), done_on: z.string().min(1) }))
    .default([]),
  /**
   * The embedded `crops` row, which PostgREST hands over as an object.
   *
   * The slug and nothing else. A planting names its crop by identity in the
   * database, because which row a slug means is a fact about the project, and
   * by slug everywhere above it, because that is what a curated record is keyed
   * on. This is the one place the two meet.
   */
  crops: z.object({ slug: z.string().min(1) }),
});

/** One `locations` row, as the space that sits in it embeds it. */
export const heldLocationSchema = z.object({
  /**
   * The row's own identity, which is what a bed added later attaches to.
   *
   * Read back rather than remembered, because a handset that has only ever read
   * a garden minted none of its identifiers. See `add_space` in
   * `0021_add_space.sql`.
   */
  id: z.string().min(1),
  label: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string().min(1),
  country: z.string(),
  admin1: z.string().nullable(),
  source: z.string().min(1),
  /** The cell the place sits in, which is what a plan is built against. */
  climate_cell_key: z.string().nullable(),
});

/**
 * The columns that tell one gardener's spaces apart.
 *
 * Its own schema because two reads begin from it and neither is the other. This
 * one goes on to read the whole space; `apps/app/src/garden/link-space.ts` asks
 * for these four and the place, because all it has to do is recognise a row it
 * wrote itself. One description of what identifies a space, rather than two that
 * would drift.
 */
export const heldSpaceIdentitySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  exposure: z.string().min(1),
  placement: z.string().min(1),
});

/** One `garden_spaces` row, with its place, its containers and its plantings. */
export const heldSpaceSchema = heldSpaceIdentitySchema.extend({
  purpose: z.string().nullable(),
  aspect_degrees: z.number().nullable(),
  sun_hours_estimate: z.number().nullable(),
  shade_level: z.string().min(1),
  grow_light: z.string().min(1),
  /** When the space was written, which is the order a garden's spaces are in. */
  created_at: z.string().min(1),
  /**
   * The day the bed was rested, or null while it is being tended.
   *
   * Read back because a rested bed produces no candidate at all, so a garden
   * that came back without it would start planning for a bed the gardener put
   * down. See `0039_a_bed_can_rest.sql`.
   */
  resting_since: z.string().nullable(),
  /** The day the offer to rest was last made, or null. */
  rest_offered_on: z.string().nullable(),
  /** The day the gardener last said they are still tending it, or null. */
  still_tending_said_on: z.string().nullable(),
  /**
   * The day the product rested this bed itself, or null.
   *
   * Read back because it is what makes the coming-back question survive a
   * reinstall: a gardener who was rested for and then signed in on another
   * handset would otherwise be handed a bed that is resting with nothing
   * anywhere to say why or to start it again.
   */
  rested_while_away_on: z.string().nullable(),
  /** The embedded `locations` row, which PostgREST hands over as an object. */
  locations: heldLocationSchema,
  containers: z.array(heldContainerSchema),
  plantings: z.array(heldPlantingSchema),
});

/** One `greenhouse_profiles` row, which only a greenhouse space has. */
export const heldGreenhouseSchema = z.object({
  garden_space_id: z.string().min(1),
  structure: z.string().min(1),
  heating: z.string().min(1),
  heater_set_point_c: z.number().nullable(),
  ventilation: z.string().min(1),
  shading: z.string().min(1),
  thermometer: z.string().min(1),
  glazing_layers: z.number().nullable(),
  floor_area_m2: z.number().nullable(),
});

/** One `climate_cells` row, which is exactly the row `climateCellColumns` writes. */
export const heldCellSchema = z.object({
  cell_key: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  hardiness_zone: z.string().min(1),
  zone_source: z.string().min(1),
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

/**
 * The `profiles` columns a garden is planned against.
 *
 * How much time the gardener will give, and nothing else. It is three columns
 * rather than one because that is what the answer is: an amount, a unit and a
 * period, which `minutesAWeekOf` crosses to the one figure the planner reads.
 * `weekly_time_budget` is not read here at all, because a band is a coarser
 * statement of the same answer and reading it would be reading it twice.
 *
 * The two unit settings sit in the same row and are not read here either: they
 * are a display preference the device already holds, and the slice that first
 * writes them at run time is where they start coming back.
 */
export const heldProfileSchema = z.object({
  time_investment_amount: z.number().int().positive(),
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});

/** One space the database holds, with everything in it. */
export type HeldSpace = z.infer<typeof heldSpaceSchema>;

/** One greenhouse profile the database holds. */
export type HeldGreenhouse = z.infer<typeof heldGreenhouseSchema>;

/** One climate cell the database holds. */
export type HeldCell = z.infer<typeof heldCellSchema>;

/** How many characters of an ISO instant are its calendar date. */
const ISO_DATE_LENGTH = 10;

/**
 * The calendar day a stamped instant falls on.
 *
 * The UTC date, which is the exact inverse of `instantFor` above: every
 * planting this product writes is stamped at noon UTC precisely so that the day
 * survives the round trip whatever offset the garden is on.
 *
 * @param instant - The column's value, as the read hands it over.
 * @returns The date, as `YYYY-MM-DD`.
 * @throws {RangeError} When the value is not an instant at all, which is a
 *   database that disagrees with its own column type.
 */
function dayOf(instant: string): string {
  return new Date(instant).toISOString().slice(0, ISO_DATE_LENGTH);
}

/** Turns a nullable column into an absent property, which is what the domain expects. */
function optional<TValue>(key: string, value: TValue | null): Record<string, TValue> {
  return value === null ? {} : { [key]: value };
}

/** One container, as the domain states it. */
function containerFrom(row: z.infer<typeof heldContainerSchema>): unknown {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    depth_cm: row.depth_cm,
    quantity: row.quantity,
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

/**
 * One planting, as the domain states it.
 *
 * **Every field a planting carries comes back, and five of them arrived late.**
 *
 * `supply_marks` was the first, on 20 August 2026, and it had to be: the
 * acquisition family refuses to raise a job for a supply marked `have_it`, so a
 * mark that did not come back would put every seed job the gardener had already
 * dealt with back on their list the day they signed in on another handset.
 *
 * `jobs_done` was the second, on 21 August, for the same reason: the validator
 * refuses a candidate of a `once_per_planting` family the plant already records,
 * so a stake that did not come back would be asked for again on the next handset
 * and again after a reinstall. Each has a table of its own and an embedded
 * select; `done_on` is the day the work happened.
 *
 * `last_watered_on`, `hardening_off_days_done` and `last_hardened_off_on` are
 * the last three, and each is a column on the planting rather than a table,
 * because each is one fact about the plant rather than an answer per key. Both
 * watering rules read the first and hold the next card back until the stage
 * cadence has passed, and `hardeningChain` reads the other two and decides both
 * the next day of the run and the day the plants can go out. Until
 * `0031_what_the_gardener_did_on_the_day.sql` there was no column to come back
 * from: a gardener who reinstalled mid-season was asked to water everything on
 * the first morning back, and a fortnight of hardening off started again.
 *
 * `shade_up_until` is the sixth, and it is one column for the same reason: one
 * fact about the plant. `ruleHeatProtect` reads it across every plant of one
 * crop in one container and stays silent while today is inside it, so a day that
 * did not come back would ask a gardener to shade a bed they already shaded
 * every morning of the spell. See `0032_what_the_shade_is_standing_until.sql`.
 *
 * `empty_handed_pickings` and `still_picking_said_on` are the seventh and
 * eighth, and they are columns for the same reason again. Without them a
 * gardener who reinstalled would be asked to go out for a finished crop three
 * more times before the question came back, and one who had already said there
 * was more to come would be asked the whole question again on the next handset.
 * See `0038_when_a_crop_is_finished.sql`.
 */
function plantingFrom(row: z.infer<typeof heldPlantingSchema>): unknown {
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

/** The greenhouse profile, as the domain states it. */
function greenhouseFrom(row: HeldGreenhouse): unknown {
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

/**
 * One garden space, as the domain states it.
 *
 * Containers and plantings are put in identifier order, so a garden read twice
 * is the same garden both times whatever order the rows arrived in.
 *
 * @param space - The space row, with its place and everything in it.
 * @param greenhouse - Its greenhouse profile, or null where it has none.
 * @returns The space.
 * @throws {Error} When the rows do not make a space the domain accepts, which
 *   is a database that disagrees with the schema rather than anything a
 *   gardener can cause.
 */
export function gardenSpaceFrom(space: HeldSpace, greenhouse: HeldGreenhouse | null): GardenSpace {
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
    ...optional('resting_since', space.resting_since),
    ...optional('rest_offered_on', space.rest_offered_on),
    ...optional('still_tending_said_on', space.still_tending_said_on),
    ...optional('rested_while_away_on', space.rested_while_away_on),
    ...(greenhouse === null ? {} : { greenhouse: greenhouseFrom(greenhouse) }),
  });
}

/** Puts two rows in identifier order. */
function byId(left: { readonly id: string }, right: { readonly id: string }): number {
  return left.id < right.id ? -1 : Number(left.id > right.id);
}

/**
 * The measured cell, as the domain states it.
 *
 * The measurement and not the guarded reading, which is what the column holds:
 * the terrain guard runs where a cell is read rather than where it is stored,
 * and every caller of this runs it next. See `climateCellColumns` above.
 *
 * @param row - The cell row.
 * @returns The cell.
 * @throws {Error} When the row does not make a cell the domain accepts.
 */
export function climateCellFrom(row: HeldCell): ClimateCell {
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
    // Nullable rather than absent, unlike every other column read back here:
    // the domain requires the field and lets it be null, because a cell whose
    // soil never reaches the gate is a measurement and not a gap.
    soil_temp_10c_day_of_year: row.soil_temp_10c_doy,
    source_note: row.source_note,
    computed_at: row.computed_at,
    ...optional('derived_hardiness_zone', row.derived_hardiness_zone),
  });
}
