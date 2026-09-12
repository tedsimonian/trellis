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
  growLightSchema,
  growingMediumSchema,
  locationSourceSchema,
  plantingSourceSchema,
  plantingStatusSchema,
  readinessMarkSchema,
  shadeLevelSchema,
  spacePlacementSchema,
  spacePurposeSchema,
  stageKeySchema,
  supplyKindSchema,
  taskStatusSchema,
  temperatureUnitSchema,
  timePeriodSchema,
  timeUnitSchema,
  unitSystemSchema,
  urgencySchema,
  zoneSourceSchema,
} from '@trellis/domain';
import { z } from 'zod';

/**
 * Every row this engine reads, as the shape it must arrive in.
 *
 * One file rather than a schema beside each reader, because these are one
 * description of one database and a reader that declared its own would be a
 * second opinion about the same table. Each schema names only the columns its
 * readers use: a column added to a table is not a reason to change a file that
 * does not read it.
 *
 * Every enumeration is the generated one from `@trellis/domain`, so a value the
 * catalogue no longer declares fails here rather than reaching the generator.
 */

/** A timestamp as PostgREST writes one, which is an ISO 8601 string. */
const timestampSchema = z.string().min(1);

/** A `date` column as PostgREST writes one, which is already a calendar day. */
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);

/** The garden space itself, without the things that hang off it. */
export const spaceRowSchema = z.object({
  id: z.uuid(),
  profile_id: z.uuid(),
  name: z.string().min(1),
  exposure: exposureSchema,
  placement: spacePlacementSchema,
  purpose: spacePurposeSchema.nullable(),
  location_id: z.uuid(),
  aspect_degrees: z.number().nullable(),
  /** Hours of sun somebody counted, or null where the gardener has not watched. */
  sun_hours_estimate: z.number().nullable(),
  shade_level: shadeLevelSchema,
  grow_light: growLightSchema,
  /**
   * The day the gardener rested this bed, or null while it is being tended.
   *
   * Read because `generateCandidates` returns nothing at all for a rested bed,
   * so a pass that did not carry it would plan a whole day's work for a bed the
   * gardener has put down. See `0039_a_bed_can_rest.sql`.
   */
  resting_since: z.string().nullable(),
});
export type SpaceRow = z.infer<typeof spaceRowSchema>;

/** Where the space is, which is also where its weather and its climate cell come from. */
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

/**
 * The profile that owns the space, for the settings the pass reads off it.
 *
 * Both unit columns are nullable, which is migration 0035: null is what the row
 * says when nobody has answered yet, and `unitPreferencesOf` is the one place
 * that answer is filled in.
 *
 * The three investment columns are migration 0053 and none of them is nullable,
 * because a time investment is an amount, a unit and a period and a row holding
 * some of them would be a week nobody chose. The amount is held to a whole
 * number above nought here, which is the column's own
 * `time_investment_is_some_time` check read back: a row that broke it would be
 * a figure the gardener never gave, and a read that says so beats a pass that
 * plans against it.
 *
 * `weekly_time_budget` is deliberately absent. The band still exists and an
 * installed app still writes it, and nothing the engine does reads it any more:
 * every gate that used to is on the figure these three come to.
 */
export const profileRowSchema = z.object({
  id: z.uuid(),
  timezone: z.string().min(1),
  length_unit_system: unitSystemSchema.nullable(),
  temperature_unit: temperatureUnitSchema.nullable(),
  time_investment_amount: z.number().int().positive(),
  time_investment_unit: timeUnitSchema,
  time_investment_period: timePeriodSchema,
});
export type ProfileRow = z.infer<typeof profileRowSchema>;

export const containerRowSchema = z.object({
  id: z.uuid(),
  kind: containerKindSchema,
  label: z.string().min(1),
  depth_cm: z.number(),
  /**
   * The band that depth was answered as, or null where the figure is the answer.
   *
   * The engine plans against the figure and never states a size to anybody, so
   * it reads no band to decide anything. It reads them all the same, because a
   * container built without them is a container this pass would hold as measured
   * when the gardener had described it; the two sides come with their own
   * figures for the same reason, since a band with no figure behind it is half
   * an answer and the domain's own schema refuses one.
   */
  depth_band: containerDepthBandSchema.nullable(),
  length_cm: z.number().nullable(),
  length_band: containerLengthBandSchema.nullable(),
  width_cm: z.number().nullable(),
  width_band: containerLengthBandSchema.nullable(),
  volume_l: z.number().nullable(),
  growing_medium: growingMediumSchema.nullable(),
  /** Null on every container written before the column existed, which is an answer. */
  already_filled: z.boolean().nullable(),
  /**
   * The day the gardener rested this container, or null while they tend it.
   *
   * Read for the reason the bed's own day is read: `resolvePlantings` drops
   * every planting standing in a resting container before a rule runs, so a pass
   * that did not carry it would hand out a morning's work for a container the
   * gardener put down. See `0044_resting_one_container_and_coming_back.sql`.
   */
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
  /** Null on every planting written before the column existed, which is an answer. */
  raised_under_cover: z.boolean().nullable(),
  /**
   * The day this plant was last watered, or null where it never has been.
   *
   * A `date` column, so it arrives as the same `YYYY-MM-DD` the domain states
   * and needs none of the timezone reasoning the two `timestamptz` columns above
   * it do. Derived from the task history until
   * `0031_what_the_gardener_did_on_the_day.sql` gave it a column of its own.
   */
  last_watered_on: daySchema.nullable(),
  /** How many days of the hardening-off run the gardener has confirmed. */
  hardening_off_days_done: z.number().int(),
  /** The day the most recent of them was confirmed, or null where none has been. */
  last_hardened_off_on: daySchema.nullable(),
  /**
   * The last day the shade over this plant is standing, or null where none is.
   *
   * An until rather than an on, and the one date on a planting that is
   * deliberately in the future: `ruleHeatProtect` stays silent while today is
   * inside it rather than asking a gardener to shade a bed they already shaded.
   * See `0032_what_the_shade_is_standing_until.sql`.
   */
  shade_up_until: daySchema.nullable(),
  /**
   * How many picking jobs in a row the gardener answered *I did not*.
   *
   * One of the two triggers for asking whether the crop is finished, and it has
   * to be read rather than derived: the answer log is a fact about a device and
   * a scheduled pass has none of it. Nought on every plant nobody has been out
   * for empty handed. See `0038_when_a_crop_is_finished.sql`.
   */
  empty_handed_pickings: z.number().int(),
  /**
   * The day the gardener last said there was more to come, or null where they
   * never have.
   *
   * A `date` column, like the four above it. It is what stops the picking-window
   * trigger asking the same question again the next morning: the gardener has
   * answered it once and the window has not moved.
   */
  still_picking_said_on: daySchema.nullable(),
  /**
   * The embedded `planting_supply_marks` rows, which PostgREST hands over as an
   * array.
   *
   * What the gardener has said about already owning each kind of supply for this
   * plant. Empty on a plant nobody has said anything about, which is every plant
   * until they mark one off or answer the job asking them to get it, so the
   * array is empty rather than the field being missing.
   */
  planting_supply_marks: z
    .array(z.object({ supply: supplyKindSchema, mark: readinessMarkSchema }))
    .default([]),
  /**
   * The embedded `planting_jobs_done` rows, which PostgREST hands over as an
   * array.
   *
   * The jobs that only ever happen once to this plant and are finished. Empty
   * on a plant nothing has been done to, which is every plant until the gardener
   * answers one of them. `done_on` is a `date` column, so it arrives as the same
   * `YYYY-MM-DD` the domain states and needs none of the timezone reasoning the
   * two `timestamptz` columns above it do.
   */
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

/**
 * A published crop, carrying the whole validated record.
 *
 * `document` is the record `pnpm crops:publish` wrote, so the engine reads the
 * same bytes the curator validated rather than reassembling a record out of the
 * six `crop*` tables. The six tables exist so the database can be queried about
 * a crop; the document is what the engine plans against.
 */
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

/**
 * A released task, in every column the domain's own `Task` carries.
 *
 * The whole row rather than the four fields duplicate suppression reads,
 * because the generation context takes real tasks and a partial one would be a
 * shape that says it is a task and is not.
 */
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
