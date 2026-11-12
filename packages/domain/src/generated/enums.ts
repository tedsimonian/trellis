// GENERATED FILE. DO NOT EDIT.
// Source of truth: data/enums/*.yaml
// Regenerate with: pnpm generate
// Adding a value is a change to the source of truth above, not an edit to this
// file, and a value that has shipped is never removed: the new one is added and
// the old one is left in place.

import { z } from 'zod';

import type { EnumDefinition } from '../enum-definition.js';

/**
 * Who paid for a model call. One column, recorded from the first run, because it is the difference
 * between "this call cost four tenths of a cent" and "this call cost four tenths of a cent and the
 * user paid for it".
 */
export const AGENT_KEY_OWNER_VALUES = ['platform', 'user'] as const;

export type AgentKeyOwner = (typeof AGENT_KEY_OWNER_VALUES)[number];

export const agentKeyOwnerSchema = z.enum(AGENT_KEY_OWNER_VALUES);

/**
 * Which provider created the account. The first provider is sticky and the sign-in screen tells a
 * returning user which one they used, so this is a column from the first user onward rather than a
 * later feature.
 */
export const AUTH_PROVIDER_VALUES = ['google', 'apple'] as const;

export type AuthProvider = (typeof AUTH_PROVIDER_VALUES)[number];

export const authProviderSchema = z.enum(AUTH_PROVIDER_VALUES);

/**
 * The minimum capability contract a purpose needs. The routing key is the tier and never the model,
 * so which model serves a tier is registry data.
 */
export const CAPABILITY_TIER_VALUES = ['full', 'reduced'] as const;

export type CapabilityTier = (typeof CAPABILITY_TIER_VALUES)[number];

export const capabilityTierSchema = z.enum(CAPABILITY_TIER_VALUES);

/**
 * How well supported a field group is. This enumeration has teeth: no task ever cites a `low`
 * field. Watering a `low` crop falls back to the general vegetable band instead. It is the
 * mechanism behind the rule that silence is always safe and invention never is.
 */
export const CONFIDENCE_VALUES = ['high', 'medium', 'low'] as const;

export type Confidence = (typeof CONFIDENCE_VALUES)[number];

export const confidenceSchema = z.enum(CONFIDENCE_VALUES);

/**
 * How a disagreement between sources was settled. Recorded rather than erased, so the next curation
 * pass does not re-litigate it and so a user asking why gets a real answer.
 */
export const CONFLICT_RESOLUTION_VALUES = [
  'higher_tier_won',
  'widened_range',
  'regional_override',
  'unresolved',
] as const;

export type ConflictResolution = (typeof CONFLICT_RESOLUTION_VALUES)[number];

export const conflictResolutionSchema = z.enum(CONFLICT_RESOLUTION_VALUES);

/**
 * How deep a gardener said a container is, as the banded answers the soil depth question offers. It
 * is the answer itself, and the centimetre figure on the container is derived from it, so a
 * correction to the derivation re-derives every row rather than guessing which band produced a
 * stored number. Each unit system has its own five, declared shallowest first, because the
 * boundaries are chosen per system rather than converted; the two runs are not comparable with each
 * other, which is why the whole vocabulary is unordered. The figure each band means lives with the
 * boundaries, in DEPTH_BANDS in @trellis/domain.
 */
export const CONTAINER_DEPTH_BAND_VALUES = [
  'under-10cm',
  '10cm-20cm',
  '20cm-30cm',
  '30cm-60cm',
  'over-60cm',
  'under-4in',
  '4in-8in',
  '8in-12in',
  '12in-24in',
  'over-24in',
] as const;

export type ContainerDepthBand = (typeof CONTAINER_DEPTH_BAND_VALUES)[number];

export const containerDepthBandSchema = z.enum(CONTAINER_DEPTH_BAND_VALUES);

/**
 * What the plants are growing in, at the only grain a gardener can answer without being taught the
 * vocabulary first. Shared between the crop record's `container_kinds` allow-list and the
 * `containers.kind` column, so a crop cannot declare suitability for something a user cannot own.
 */
export const CONTAINER_KIND_VALUES = ['container', 'plot'] as const;

export type ContainerKind = (typeof CONTAINER_KIND_VALUES)[number];

export const containerKindSchema = z.enum(CONTAINER_KIND_VALUES);

/**
 * How long or how wide a gardener said a bed is, as the banded answers both questions offer. One
 * vocabulary rather than two, because the two questions are asked from the same table: a bed
 * narrower than a metre and a bed shorter than a metre are the same answer about a different side.
 * It is the answer itself, and the centimetre figure on the container is derived from it, so a
 * correction to the derivation re-derives every row rather than guessing which band produced a
 * stored number. Each unit system has its own four, declared shortest first, because the boundaries
 * are whole feet rather than the metric ones converted; the two runs are not comparable with each
 * other, which is why the whole vocabulary is unordered. The figure each band means lives with the
 * boundaries, in LENGTH_BANDS in @trellis/domain.
 */
export const CONTAINER_LENGTH_BAND_VALUES = [
  'under-1m',
  '1m-2m',
  '2m-4m',
  'over-4m',
  'under-3ft',
  '3ft-6ft',
  '6ft-12ft',
  'over-12ft',
] as const;

export type ContainerLengthBand = (typeof CONTAINER_LENGTH_BAND_VALUES)[number];

export const containerLengthBandSchema = z.enum(CONTAINER_LENGTH_BAND_VALUES);

/**
 * What a container is made of, asked once the gardener has said they have a container rather than a
 * plot. Null is a real answer and means nobody has said, which is not a default: the question
 * offers a way to skip it and a skipped answer is recorded as skipped.
 */
export const CONTAINER_MATERIAL_VALUES = [
  'terracotta',
  'plastic',
  'wood',
  'fabric',
  'metal',
] as const;

export type ContainerMaterial = (typeof CONTAINER_MATERIAL_VALUES)[number];

export const containerMaterialSchema = z.enum(CONTAINER_MATERIAL_VALUES);

/**
 * What the gardener would call the thing they grow in, asked once they have said which kind it is.
 * A label and nothing more: nothing branches on it, nothing filters on it and no task reads it, so
 * the kind, the depth, the material and the fill still carry every difference. Null means nobody
 * has said, which is not a default. `decisions/0031` says what this rules out.
 */
export const CONTAINER_TYPE_VALUES = [
  'pot',
  'tub',
  'tray',
  'grow_bag',
  'ground',
  'raised_bed',
] as const;

export type ContainerType = (typeof CONTAINER_TYPE_VALUES)[number];

export const containerTypeSchema = z.enum(CONTAINER_TYPE_VALUES);

/**
 * How far a wrong crop fact reaches. This is what triage sorts on, because one report of a wrong
 * frost tolerance outranks twenty reports of a wrong mature height.
 */
export const CORRECTION_BLAST_RADIUS_VALUES = [
  'cosmetic',
  'single_planting',
  'single_space',
  'zone_wide',
  'all_users',
] as const;

export type CorrectionBlastRadius = (typeof CORRECTION_BLAST_RADIUS_VALUES)[number];

export const correctionBlastRadiusSchema = z.enum(CORRECTION_BLAST_RADIUS_VALUES);

/**
 * What the plant is grown for. This is the axis that lets the recommendation balance a first
 * garden, and the axis that keeps fruit and ornamentals a data change rather than a rewrite.
 */
export const CROP_CATEGORY_VALUES = [
  'vegetable_leaf',
  'vegetable_root',
  'vegetable_fruit',
  'legume',
  'herb',
  'flowering_annual',
  'soft_fruit',
  'tree_fruit',
  'ornamental',
] as const;

export type CropCategory = (typeof CROP_CATEGORY_VALUES)[number];

export const cropCategorySchema = z.enum(CROP_CATEGORY_VALUES);

/**
 * Where a reported data problem has got to. Triage is by blast radius, not by report count.
 */
export const CROP_CORRECTION_STATUS_VALUES = ['reported', 'triaged', 'fixed', 'declined'] as const;

export type CropCorrectionStatus = (typeof CROP_CORRECTION_STATUS_VALUES)[number];

export const cropCorrectionStatusSchema = z.enum(CROP_CORRECTION_STATUS_VALUES);

/**
 * The practical rotation and pest family, which is the botanical family where the two agree. It
 * drives the cross-crop consistency linter.
 */
export const CROP_FAMILY_VALUES = [
  'brassica',
  'solanaceae',
  'fabaceae',
  'apiaceae',
  'asteraceae',
  'amaranthaceae',
  'cucurbit',
  'allium',
  'lamiaceae',
  'poaceae',
  'rosaceae',
  'ericaceae',
  'other',
] as const;

export type CropFamily = (typeof CROP_FAMILY_VALUES)[number];

export const cropFamilySchema = z.enum(CROP_FAMILY_VALUES);

/**
 * Whether the crop's development is triggered by photoperiod, which is the one case where a
 * frost-anchored calendar is not enough and a latitude rule is needed as well.
 */
export const DAYLENGTH_SENSITIVITY_VALUES = [
  'day_neutral',
  'long_day',
  'short_day',
  'intermediate',
] as const;

export type DaylengthSensitivity = (typeof DAYLENGTH_SENSITIVITY_VALUES)[number];

export const daylengthSensitivitySchema = z.enum(DAYLENGTH_SENSITIVITY_VALUES);

/**
 * What `days_to_maturity` is counted from. Seed houses and extension services count from different
 * events for the same crop, so recording the basis is the difference between a usable number and a
 * misleading one.
 */
export const DAYS_TO_MATURITY_BASIS_VALUES = [
  'sowing',
  'transplant',
  'last_frost',
  'bud_break',
  'planting_year',
] as const;

export type DaysToMaturityBasis = (typeof DAYS_TO_MATURITY_BASIS_VALUES)[number];

export const daysToMaturityBasisSchema = z.enum(DAYS_TO_MATURITY_BASIS_VALUES);

/**
 * What a diary entry is about. The diary is written rather than derived, so that correcting a crop
 * record cannot retroactively change what the user was told.
 */
export const DIARY_ENTRY_KIND_VALUES = [
  'task_released',
  'task_completed',
  'task_cancelled',
  'task_expired',
  'stage_change',
  'weather_event',
  'engine_assumption',
  'crop_correction',
  'user_note',
] as const;

export type DiaryEntryKind = (typeof DIARY_ENTRY_KIND_VALUES)[number];

export const diaryEntryKindSchema = z.enum(DIARY_ENTRY_KIND_VALUES);

/**
 * How hard the crop is for someone who has never gardened, on a fixed five-point scale. An integer
 * enumeration rather than a free scale, so a 6 is a bug rather than a harder crop.
 */
export const DIFFICULTY_VALUES = [1, 2, 3, 4, 5] as const;

export type Difficulty = (typeof DIFFICULTY_VALUES)[number];

export const difficultySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/**
 * What the growing space is exposed to. This value gates which task families fire at all, so the
 * three exposures share one pipeline rather than forking it.
 */
export const EXPOSURE_VALUES = ['outdoor', 'greenhouse', 'indoor'] as const;

export type Exposure = (typeof EXPOSURE_VALUES)[number];

export const exposureSchema = z.enum(EXPOSURE_VALUES);

/**
 * What a single flower carries. The crop record lists every kind of flower the plant opens, in the
 * order a gardener first sees them, which is why the vocabulary describes one flower rather than
 * the whole plant. A crop that opens one kind lists one value and a crop that opens both lists
 * both. The failure it exists to prevent is a beginner watching a cucurbit's opening flush of male
 * flowers drop and concluding the plant has failed, when nothing is wrong and the female flowers
 * have simply not opened yet.
 */
export const FLOWER_SEX_VALUES = ['perfect', 'male', 'female'] as const;

export type FlowerSex = (typeof FLOWER_SEX_VALUES)[number];

export const flowerSexSchema = z.enum(FLOWER_SEX_VALUES);

/**
 * How likely frost is, as a band rather than a raw probability. Both frost providers produce a
 * probability and this band is derived from it in exactly one place, so moving from the multi-model
 * fallback to the 50-member ensemble changes a threshold table here. It takes more than that
 * elsewhere: the ensemble reading needs a fetch nobody has written, and changing the table without
 * it grades the four-model reading down and withholds the frost card. decisions/0006.
 */
export const FROST_BAND_VALUES = ['none', 'watch', 'elevated', 'high'] as const;

export type FrostBand = (typeof FROST_BAND_VALUES)[number];

export const frostBandSchema = z.enum(FROST_BAND_VALUES);

/**
 * How a frost probability was computed, which is what selects the band threshold table. Recorded on
 * every forecast day so the engine can never compare a quantised share against a threshold meant
 * for a continuous one.
 */
export const FROST_PROBABILITY_RESOLUTION_VALUES = ['multi_model', 'ensemble', 'observed'] as const;

export type FrostProbabilityResolution = (typeof FROST_PROBABILITY_RESOLUTION_VALUES)[number];

export const frostProbabilityResolutionSchema = z.enum(FROST_PROBABILITY_RESOLUTION_VALUES);

/**
 * How much frost the plant survives during a growing season. Ordered from most to least tolerant so
 * the consistency linter can compare within a family. This is not winter hardiness: that question
 * lives in the `perennial` group and is a different field with different data.
 */
export const FROST_TOLERANCE_VALUES = [
  'very_hardy',
  'hardy',
  'half_hardy',
  'tender',
  'very_tender',
] as const;

export type FrostTolerance = (typeof FROST_TOLERANCE_VALUES)[number];

export const frostToleranceSchema = z.enum(FROST_TOLERANCE_VALUES);

/**
 * What heating the greenhouse has. It decides which calendar the greenhouse keeps: decisions/0042.
 */
export const GREENHOUSE_HEATING_VALUES = [
  'none',
  'frost_free_heater',
  'thermostatic_heater',
] as const;

export type GreenhouseHeating = (typeof GREENHOUSE_HEATING_VALUES)[number];

export const greenhouseHeatingSchema = z.enum(GREENHOUSE_HEATING_VALUES);

/**
 * What quantity a greenhouse reading carries. One row per quantity, so a min-max thermometer
 * produces two rows.
 */
export const GREENHOUSE_READING_KIND_VALUES = [
  'air_temp_min',
  'air_temp_max',
  'air_temp_current',
  'relative_humidity',
] as const;

export type GreenhouseReadingKind = (typeof GREENHOUSE_READING_KIND_VALUES)[number];

export const greenhouseReadingKindSchema = z.enum(GREENHOUSE_READING_KIND_VALUES);

/**
 * Who supplied a greenhouse reading. Both doors exist from record one so that adding sensors
 * changes nothing downstream.
 */
export const GREENHOUSE_READING_SOURCE_VALUES = ['user_reported', 'sensor'] as const;

export type GreenhouseReadingSource = (typeof GREENHOUSE_READING_SOURCE_VALUES)[number];

export const greenhouseReadingSourceSchema = z.enum(GREENHOUSE_READING_SOURCE_VALUES);

/**
 * What reduces incoming solar gain, which raises the outdoor temperature at which an excursion
 * becomes likely.
 */
export const GREENHOUSE_SHADING_VALUES = [
  'none',
  'shade_paint',
  'shade_cloth',
  'automatic',
] as const;

export type GreenhouseShading = (typeof GREENHOUSE_SHADING_VALUES)[number];

export const greenhouseShadingSchema = z.enum(GREENHOUSE_SHADING_VALUES);

/**
 * What kind of structure the greenhouse is. User-supplied at space creation, which is deterministic
 * context the vision explicitly permits.
 */
export const GREENHOUSE_STRUCTURE_VALUES = [
  'freestanding_glass',
  'freestanding_polycarbonate',
  'polytunnel',
  'lean_to',
  'cold_frame',
  'window_greenhouse',
] as const;

export type GreenhouseStructure = (typeof GREENHOUSE_STRUCTURE_VALUES)[number];

export const greenhouseStructureSchema = z.enum(GREENHOUSE_STRUCTURE_VALUES);

/**
 * What instrument is in the greenhouse. The interior temperature is the one quantity the app cannot
 * derive from anything, so this field decides whether the engine can ever know it.
 */
export const GREENHOUSE_THERMOMETER_VALUES = [
  'none',
  'min_max_thermometer',
  'digital_hygrometer',
  'connected_sensor',
] as const;

export type GreenhouseThermometer = (typeof GREENHOUSE_THERMOMETER_VALUES)[number];

export const greenhouseThermometerSchema = z.enum(GREENHOUSE_THERMOMETER_VALUES);

/**
 * How the greenhouse sheds heat, which decides whether a ventilation task is an instruction to the
 * user or a note that it will happen by itself.
 */
export const GREENHOUSE_VENTILATION_VALUES = [
  'none',
  'manual_vents_only',
  'automatic_vent_openers',
  'powered_fan',
] as const;

export type GreenhouseVentilation = (typeof GREENHOUSE_VENTILATION_VALUES)[number];

export const greenhouseVentilationSchema = z.enum(GREENHOUSE_VENTILATION_VALUES);

/**
 * What artificial light the space has, which decides whether a `yes_with_grow_light` crop is viable
 * in it.
 */
export const GROW_LIGHT_VALUES = ['none', 'supplemental', 'primary'] as const;

export type GrowLight = (typeof GROW_LIGHT_VALUES)[number];

export const growLightSchema = z.enum(GROW_LIGHT_VALUES);

/**
 * What a container is filled with, which is a different question from what the container is. Shared
 * between the crop record's `medium.media` allow-list and the `containers.growing_medium` column,
 * so a crop cannot declare suitability for a fill a gardener cannot record. The container spec card
 * reads it for the Fill row, and the failure it exists to prevent is a gardener filling a pot with
 * garden soil and losing the crop to compaction.
 */
export const GROWING_MEDIUM_VALUES = [
  'garden_soil',
  'raised_bed_mix',
  'soilless_potting_mix',
] as const;

export type GrowingMedium = (typeof GROWING_MEDIUM_VALUES)[number];

export const growingMediumSchema = z.enum(GROWING_MEDIUM_VALUES);

/**
 * Whether a fruiting crop keeps extending from its growing tip or stops at a set size. It is the
 * fact that decides whether side shoots are pinched and how much support the plant needs, and it is
 * the reason pinching cannot be a rule about tomatoes in general. Absent on every crop the
 * distinction does not describe, which is every crop that is not trained.
 */
export const GROWTH_HABIT_VALUES = ['indeterminate', 'determinate'] as const;

export type GrowthHabit = (typeof GROWTH_HABIT_VALUES)[number];

export const growthHabitSchema = z.enum(GROWTH_HABIT_VALUES);

/**
 * How the crop is taken, which decides whether `harvest` is one task or a repeating one and
 * therefore how the task volume for the crop behaves.
 */
export const HARVEST_METHOD_VALUES = [
  'single_cut',
  'cut_and_come_again',
  'successive_pick',
  'lift_whole',
  'dig',
] as const;

export type HarvestMethod = (typeof HARVEST_METHOD_VALUES)[number];

export const harvestMethodSchema = z.enum(HARVEST_METHOD_VALUES);

/**
 * What the gardener can actually do about a run of hot days, per crop. An interrupt with no action
 * is bad news and nothing else, so a curated heat response has to name at least one of these. A
 * closed vocabulary because each value is one written instruction in the task, and an action
 * nothing publishes for this crop must not be offered for it.
 */
export const HEAT_RELIEF_VALUES = ['shade', 'water_timing', 'harvest_early'] as const;

export type HeatRelief = (typeof HEAT_RELIEF_VALUES)[number];

export const heatReliefSchema = z.enum(HEAT_RELIEF_VALUES);

/**
 * What a run of hot days does to a crop. A closed vocabulary because each value is a different
 * sentence the product says and a different thing the gardener does about it, so a crop that fails
 * a new way needs a new template rather than the nearest existing one. A crop with no curated heat
 * response carries no `heat` group at all, which is why there is no `none` value here.
 */
export const HEAT_STRESS_RESPONSE_VALUES = [
  'bolt',
  'flower_drop',
  'poor_fruit_set',
  'poor_pod_set',
] as const;

export type HeatStressResponse = (typeof HEAT_STRESS_RESPONSE_VALUES)[number];

export const heatStressResponseSchema = z.enum(HEAT_STRESS_RESPONSE_VALUES);

/**
 * The relative-humidity band a crop wants under cover, as a band rather than a percentage. A
 * percentage is refused deliberately: no reference agrees to that resolution and nobody without a
 * hygrometer can observe it.
 */
export const HUMIDITY_BAND_VALUES = ['dry', 'moderate', 'humid', 'avoid_high'] as const;

export type HumidityBand = (typeof HUMIDITY_BAND_VALUES)[number];

export const humidityBandSchema = z.enum(HUMIDITY_BAND_VALUES);

/**
 * Whether the crop can be grown indoors, and on what terms. This enumeration also closes a real
 * YAML footgun: unquoted `no` parses as boolean false, and a downstream truth test then reads it
 * correctly by accident. Typed as a closed string vocabulary, the parse fails loudly instead.
 */
export const INDOOR_VIABLE_VALUES = ['no', 'yes', 'yes_with_grow_light'] as const;

export type IndoorViable = (typeof INDOOR_VIABLE_VALUES)[number];

export const indoorViableSchema = z.enum(INDOOR_VIABLE_VALUES);

/**
 * Whether the crop has a second sowing late in the year, after its curated spring band has shut,
 * and how that sowing is dated. The curated band opens on an offset every extension service
 * publishes and closes on a bound ten of the thirteen conflict notes on that field call the
 * curator's own, so a gardener who set a garden up in August was offered nothing at all. The engine
 * answered that by deriving a late window for every crop alike. This field is where the answer
 * belongs instead, because when a crop may be sown is agronomic advice and a beginner given the
 * wrong one loses their first crop.
 */
export const LATE_SOWING_HABIT_VALUES = [
  'counted_back_from_frost',
  'overwinters_from_autumn_sowing',
  'none',
  'not_curated',
] as const;

export type LateSowingHabit = (typeof LATE_SOWING_HABIT_VALUES)[number];

export const lateSowingHabitSchema = z.enum(LATE_SOWING_HABIT_VALUES);

/**
 * Which step of the design system's four-step leaf ramp a crop's foliage sits on. The garden draws
 * nine silhouettes rather than one drawing per crop, so colour is the only thing that tells two
 * crops on the same silhouette apart, and this is the half of it that answers for the leaves. The
 * values are the earth palette's own leaf tokens and nothing else: a crop chooses a step of a ramp
 * the design system already publishes, and never a colour of its own. The order is declared, from
 * the lightest tone to the darkest, and the drawing reads it as an order rather than as a set of
 * names. Like `plant_archetype` it is uncited, because no extension source publishes how green a
 * plant is.
 */
export const LEAF_TONE_VALUES = ['leaf1', 'leaf2', 'leaf3', 'leaf4'] as const;

export type LeafTone = (typeof LEAF_TONE_VALUES)[number];

export const leafToneSchema = z.enum(LEAF_TONE_VALUES);

/**
 * How long the plant lives and therefore what shape its calendar has. This is the field that
 * decides whether a record needs the `perennial` group.
 */
export const LIFECYCLE_VALUES = [
  'annual',
  'biennial',
  'tender_perennial',
  'herbaceous_perennial',
  'woody_perennial',
  'bulb',
] as const;

export type Lifecycle = (typeof LIFECYCLE_VALUES)[number];

export const lifecycleSchema = z.enum(LIFECYCLE_VALUES);

/**
 * Where the coordinates came from. Recorded because location must be a first-class editable field
 * rather than implicitly the device, which is both a documented category-wide complaint and the
 * thing that makes testing a North American garden from another continent work.
 */
export const LOCATION_SOURCE_VALUES = ['gps', 'manual'] as const;

export type LocationSource = (typeof LOCATION_SOURCE_VALUES)[number];

export const locationSourceSchema = z.enum(LOCATION_SOURCE_VALUES);

/**
 * Which channel a notification was sent on. Three, and no fourth: two importance levels for the
 * daily digest and one for the frost interrupt. A single digest that fires loudly on a day with
 * nothing to do is muted within a fortnight, and muting it takes the interrupt down with it, so
 * which level is used is decided by whether there is work rather than by how much attention the
 * product wants. Closed because the phone creates one Android channel per value at first launch and
 * the sender names one on every push, so a fourth has to break the compile at both ends.
 */
export const NOTIFICATION_CHANNEL_VALUES = [
  'digest.quiet',
  'digest.active',
  'frost.interrupt',
] as const;

export type NotificationChannel = (typeof NOTIFICATION_CHANNEL_VALUES)[number];

export const notificationChannelSchema = z.enum(NOTIFICATION_CHANNEL_VALUES);

/**
 * A kind of message the product sends, as a gardener would name it, and the unit the gardener turns
 * on and off. It is one level above `notification_channel`, which is how a message is posted rather
 * than what it is about: the daily message is one kind on two channels, because a quiet day and a
 * busy one are the same message posted at two importance levels. Ordered, because the order
 * declared here is the order the rows are drawn in on the notification settings view. Closed
 * because every kind has to declare its own label and its own default before it can be sent, so a
 * fourth has to break the compile at both ends rather than arriving as a row nobody can answer.
 */
export const NOTIFICATION_KIND_VALUES = ['daily_message', 'frost_warning'] as const;

export type NotificationKind = (typeof NOTIFICATION_KIND_VALUES)[number];

export const notificationKindSchema = z.enum(NOTIFICATION_KIND_VALUES);

/**
 * What is taken off when a crop is pinched. The `pinch` stage action says the job happens and this
 * says which job it is, because the two kinds are opposite instructions: one removes a shoot the
 * gardener must learn to recognise and leaves the tip alone, and the other removes the tip itself.
 * A record carrying neither is a crop that is never pinched, which is most of them.
 */
export const PINCH_STYLE_VALUES = ['side_shoot', 'growing_tip'] as const;

export type PinchStyle = (typeof PINCH_STYLE_VALUES)[number];

export const pinchStyleSchema = z.enum(PINCH_STYLE_VALUES);

/**
 * Which drawn silhouette stands for this crop in the garden plot. The design system draws eleven
 * shapes at four growth stages rather than one drawing per crop, so a crop names the shape it is
 * drawn as and the fortieth crop costs no drawing at all. It is a fact about how the plant looks
 * from above, which is why it sits beside `crop_family` on the record rather than inside a cited
 * field group: no extension source publishes a silhouette.
 */
export const PLANT_ARCHETYPE_VALUES = [
  'rosette',
  'root',
  'tuber',
  'fruiting',
  'vine',
  'herb',
  'allium',
  'brassica',
  'flower',
  'tree',
  'micro',
] as const;

export type PlantArchetype = (typeof PLANT_ARCHETYPE_VALUES)[number];

export const plantArchetypeSchema = z.enum(PLANT_ARCHETYPE_VALUES);

/**
 * Whether the user started from seed or bought a plant, which decides where on the stage spine the
 * planting begins.
 */
export const PLANTING_SOURCE_VALUES = ['seed', 'seedling'] as const;

export type PlantingSource = (typeof PLANTING_SOURCE_VALUES)[number];

export const plantingSourceSchema = z.enum(PLANTING_SOURCE_VALUES);

/**
 * What state a planting is in. The last two values exist for the perennial work and are unused in
 * v1.
 */
export const PLANTING_STATUS_VALUES = [
  'planned',
  'active',
  'harvested',
  'failed',
  'removed',
  'overwintering',
  'dormant',
] as const;

export type PlantingStatus = (typeof PLANTING_STATUS_VALUES)[number];

export const plantingStatusSchema = z.enum(PLANTING_STATUS_VALUES);

/**
 * What kind of thing is going wrong, which decides the shape of the response.
 */
export const PROBLEM_KIND_VALUES = ['pest', 'disease', 'disorder'] as const;

export type ProblemKind = (typeof PROBLEM_KIND_VALUES)[number];

export const problemKindSchema = z.enum(PROBLEM_KIND_VALUES);

/**
 * How much a problem costs if it is left alone, which is how the correction queue triages.
 */
export const PROBLEM_SEVERITY_VALUES = ['low', 'moderate', 'high'] as const;

export type ProblemSeverity = (typeof PROBLEM_SEVERITY_VALUES)[number];

export const problemSeveritySchema = z.enum(PROBLEM_SEVERITY_VALUES);

/**
 * How a planting is started. An array field on the crop record: a crop may legitimately support
 * several. Six values exist for the perennial, soft-fruit and tree-fruit work and are unused in v1.
 */
export const PROPAGATION_METHOD_VALUES = [
  'direct_sow',
  'sow_indoor_transplant',
  'seedling_purchase',
  'division',
  'cutting',
  'tuber',
  'set',
  'bulb',
  'crown',
  'bare_root',
  'runner',
  'grafted',
] as const;

export type PropagationMethod = (typeof PROPAGATION_METHOD_VALUES)[number];

export const propagationMethodSchema = z.enum(PROPAGATION_METHOD_VALUES);

/**
 * What the gardener has said about already owning one kind of supply. The have-or-need mark the
 * design system puts on the container spec card, in the vocabulary the engine reads: a
 * specification nobody has confirmed is a document, and the mark is what turns it into a job. Three
 * states, because unknown is not the same as fine. Stored a row at a time in
 * `planting_supply_marks`, keyed on the plant and the supply together.
 */
export const READINESS_MARK_VALUES = ['have_it', 'need_it', 'not_said'] as const;

export type ReadinessMark = (typeof READINESS_MARK_VALUES)[number];

export const readinessMarkSchema = z.enum(READINESS_MARK_VALUES);

/**
 * What a regional override is keyed on. Every override list is empty at launch and the shape exists
 * so adding one later touches no record.
 */
export const REGION_SCOPE_VALUES = ['country', 'admin1', 'hardiness_zone', 'climate_cell'] as const;

export type RegionScope = (typeof REGION_SCOPE_VALUES)[number];

export const regionScopeSchema = z.enum(REGION_SCOPE_VALUES);

/**
 * What a sensor measures. Each value names its unit, so a stored number never needs a second column
 * to say what it is: metric on disk, converted for the gardener's chosen unit system only when it
 * is shown.
 */
export const SENSOR_QUANTITY_VALUES = [
  'rain_mm',
  'air_temp_min_c',
  'air_temp_max_c',
  'soil_moisture_pct',
  'soil_temp_c',
  'relative_humidity',
] as const;

export type SensorQuantity = (typeof SENSOR_QUANTITY_VALUES)[number];

export const sensorQuantitySchema = z.enum(SENSOR_QUANTITY_VALUES);

/**
 * Which brand or route a sensor's numbers come from. It decides how the engine gets the readings:
 * Ecowitt and Ambient Weather are pulled with the gardener's own keys, and a web push is sent by
 * the gardener's own hub.
 */
export const SENSOR_SOURCE_VALUES = ['ecowitt', 'ambient_weather', 'web_push'] as const;

export type SensorSource = (typeof SENSOR_SOURCE_VALUES)[number];

export const sensorSourceSchema = z.enum(SENSOR_SOURCE_VALUES);

/**
 * How much the space is shaded by things the sun-hours estimate does not already capture, such as a
 * wall, a fence or a tree. The vision asks for it explicitly as user-supplied context.
 */
export const SHADE_LEVEL_VALUES = ['none', 'light', 'partial', 'heavy'] as const;

export type ShadeLevel = (typeof SHADE_LEVEL_VALUES)[number];

export const shadeLevelSchema = z.enum(SHADE_LEVEL_VALUES);

/**
 * How authoritative a reference is. Lower is stronger. The reconciliation rule resolves a conflict
 * by tier before anything else.
 */
export const SOURCE_TIER_VALUES = [1, 2, 3] as const;

export type SourceTier = (typeof SOURCE_TIER_VALUES)[number];

export const sourceTierSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/**
 * Where the space physically sits. The vision names these directly: balcony, backyard, front yard,
 * greenhouse or indoors, and indoors means a windowsill, a room or a rooftop.
 */
export const SPACE_PLACEMENT_VALUES = [
  'balcony',
  'backyard',
  'front_yard',
  'rooftop',
  'patio',
  'windowsill',
  'room',
  'greenhouse_interior',
] as const;

export type SpacePlacement = (typeof SPACE_PLACEMENT_VALUES)[number];

export const spacePlacementSchema = z.enum(SPACE_PLACEMENT_VALUES);

/**
 * What the gardener says a space is for. Setting up asks it as food, flowers or both, and records
 * an indoor space as food without asking, because no flower in the catalogue grows indoors. The
 * crop shortlist narrows and orders by it alongside `crop_category`. A space with no stated
 * purpose, which is every space written before the question existed, is read as `trying_it`, which
 * excludes no category. Nothing else could derive it: a south-facing bed suits food and flowers
 * equally well, and the place says nothing about which one this person wants.
 */
export const SPACE_PURPOSE_VALUES = ['food', 'flowers', 'both', 'trying_it'] as const;

export type SpacePurpose = (typeof SPACE_PURPOSE_VALUES)[number];

export const spacePurposeSchema = z.enum(SPACE_PURPOSE_VALUES);

/**
 * What the gardener does during a stage. An array field. This is the vocabulary the generator maps
 * onto task families, so a value with no family is a crop that carries an instruction nothing will
 * ever say.
 */
export const STAGE_ACTION_VALUES = [
  'water',
  'feed',
  'thin',
  'pot_on',
  'harden_off',
  'transplant',
  'support',
  'prune',
  'pinch',
  'pollinate',
  'harvest',
  'protect',
  'vent',
  'observe',
  'mulch',
  'divide',
] as const;

export type StageAction = (typeof STAGE_ACTION_VALUES)[number];

export const stageActionSchema = z.enum(STAGE_ACTION_VALUES);

/**
 * What causes a planting to move into a stage. Each kind carries its own extra fields.
 */
export const STAGE_ENTRY_CONDITION_KIND_VALUES = [
  'task_completed',
  'user_observation',
  'elapsed_days',
  'date_relative_to_frost',
  'soil_temp_reached',
  'photoperiod_reached',
] as const;

export type StageEntryConditionKind = (typeof STAGE_ENTRY_CONDITION_KIND_VALUES)[number];

export const stageEntryConditionKindSchema = z.enum(STAGE_ENTRY_CONDITION_KIND_VALUES);

/**
 * The growth stage spine. Ordered, because the engine advances a planting along it and the linter
 * checks that stage durations sum consistently with `days_to_maturity`. The last three values exist
 * for the recurring perennial cycle.
 */
export const STAGE_KEY_VALUES = [
  'sown',
  'germinated',
  'seedling',
  'vegetative',
  'flowering',
  'fruiting',
  'harvest',
  'senescence',
  'establishment',
  'dormant',
  'bud_break',
] as const;

export type StageKey = (typeof STAGE_KEY_VALUES)[number];

export const stageKeySchema = z.enum(STAGE_KEY_VALUES);

/**
 * Who caused a status change. A closed vocabulary because an unknown actor is a bug rather than a
 * new kind of actor. This is what makes the difference between a fact and an assumption legible in
 * the diary.
 */
export const STATUS_ACTOR_VALUES = ['user', 'engine', 'agent', 'curator', 'system'] as const;

export type StatusActor = (typeof STATUS_ACTOR_VALUES)[number];

export const statusActorSchema = z.enum(STATUS_ACTOR_VALUES);

/**
 * Why a status changed. Enumerated rather than free text because the cancel rate is a tracked
 * metric with a threshold, and a string reason cannot be counted. The human sentence lives beside
 * it in `reason_detail`, which nothing branches on.
 */
export const STATUS_REASON_VALUES = [
  'user_completed',
  'user_declined',
  'rain_satisfied',
  'hard_freeze_in_window',
  'frost_risk_cleared',
  'precondition_false',
  'window_elapsed_no_response',
  'superseded_by_new_task',
  'crop_record_corrected',
  'agent_vetoed',
  'planting_removed',
  'space_archived',
  'space_rested',
  'account_purged',
] as const;

export type StatusReason = (typeof STATUS_REASON_VALUES)[number];

export const statusReasonSchema = z.enum(STATUS_REASON_VALUES);

/**
 * Whether a crop is sown once a season or sown again and again through its own window. Every record
 * answers it, because "this crop is not sown in succession" is a fact about the plant and not a
 * field somebody forgot to fill in. The failure it exists to prevent is a first season that ends in
 * week six: a gardener sows radish once, lifts it once, and the product has nothing left to say
 * until autumn.
 */
export const SUCCESSION_HABIT_VALUES = ['interval', 'single_sowing'] as const;

export type SuccessionHabit = (typeof SUCCESSION_HABIT_VALUES)[number];

export const successionHabitSchema = z.enum(SUCCESSION_HABIT_VALUES);

/**
 * How much direct sun the crop needs, as the standard horticultural band. Shared with
 * `greenhouse.targets[].light_requirement` so a crop cannot want one thing outdoors and a different
 * thing under glass.
 */
export const SUN_REQUIREMENT_VALUES = [
  'full_sun',
  'partial_sun',
  'partial_shade',
  'full_shade',
] as const;

export type SunRequirement = (typeof SUN_REQUIREMENT_VALUES)[number];

export const sunRequirementSchema = z.enum(SUN_REQUIREMENT_VALUES);

/**
 * The kinds of thing a gardener has to get hold of before a coming job can happen. Closed because
 * the acquisition rule switches exhaustively on it: a value with no rule and no template would be a
 * need the product knows about and never states. It is deliberately about supplies and never about
 * where they come from.
 */
export const SUPPLY_KIND_VALUES = [
  'seed',
  'plant',
  'growing_medium',
  'support',
  'container',
] as const;

export type SupplyKind = (typeof SUPPLY_KIND_VALUES)[number];

export const supplyKindSchema = z.enum(SUPPLY_KIND_VALUES);

/**
 * What physical support the crop needs, which is also a space-planning input at recommendation
 * time.
 */
export const SUPPORT_REQUIRED_VALUES = [
  'none',
  'stake',
  'cane',
  'cage',
  'trellis',
  'netting',
  'wires',
] as const;

export type SupportRequired = (typeof SUPPORT_REQUIRED_VALUES)[number];

export const supportRequiredSchema = z.enum(SUPPORT_REQUIRED_VALUES);

/**
 * How far a candidate got through the pipeline. Every drop is recorded rather than silently
 * truncated, because silent truncation reads as "we covered everything" when it did not.
 */
export const TASK_CANDIDATE_STATUS_VALUES = [
  'proposed',
  'rejected',
  'validated',
  'approved',
  'vetoed',
] as const;

export type TaskCandidateStatus = (typeof TASK_CANDIDATE_STATUS_VALUES)[number];

export const taskCandidateStatusSchema = z.enum(TASK_CANDIDATE_STATUS_VALUES);

/**
 * The kinds of task the deterministic generator can emit. A closed vocabulary because adding a
 * family must break the compile at every site that has to handle it: the window table, the urgency
 * ladder and the template catalogue all switch exhaustively on this value.
 */
export const TASK_FAMILY_VALUES = [
  'sow.indoor',
  'sow.direct',
  'sow.succession',
  'pot_on',
  'harden_off',
  'transplant',
  'graft',
  'water.outdoor',
  'water.indoor',
  'water.greenhouse',
  'frost.protect',
  'heat.protect',
  'thin',
  'support',
  'prune.pinch',
  'pollinate',
  'light.adjust',
  'greenhouse.condition',
  'greenhouse.vent',
  'greenhouse.read',
  'harvest',
  'acquire',
  'observe.confirm',
  'end_of_life',
] as const;

export type TaskFamily = (typeof TASK_FAMILY_VALUES)[number];

export const taskFamilySchema = z.enum(TASK_FAMILY_VALUES);

/**
 * The only mutable field on a task. Five values, of which the MVP writes four.
 */
export const TASK_STATUS_VALUES = [
  'pending',
  'released',
  'completed',
  'cancelled',
  'expired',
] as const;

export type TaskStatus = (typeof TASK_STATUS_VALUES)[number];

export const taskStatusSchema = z.enum(TASK_STATUS_VALUES);

/**
 * Where a task sits relative to its own window at a supplied time. A pure function of the task and
 * a clock, never of the wall clock, because a season that cannot be replayed cannot be tested.
 * Nothing is written when a deadline passes: the state is derived.
 */
export const TASK_WINDOW_STATE_VALUES = [
  'scheduled',
  'open',
  'approaching',
  'overdue',
  'inactive',
] as const;

export type TaskWindowState = (typeof TASK_WINDOW_STATE_VALUES)[number];

export const taskWindowStateSchema = z.enum(TASK_WINDOW_STATE_VALUES);

/**
 * Where one of a forecast day's two stated temperatures came from. Recorded once for the minimum
 * and once for the maximum, because the two fall back on their own and the minimum is the figure
 * the frost warning turns on, so no later reader can mistake a single-model aggregate reading for
 * the median of the national models. They are different numbers and were measured 6 C apart at
 * Seoul on 14 August 2026.
 */
export const TEMPERATURE_SOURCE_VALUES = ['multi_model_median', 'aggregate', 'reanalysis'] as const;

export type TemperatureSource = (typeof TEMPERATURE_SOURCE_VALUES)[number];

export const temperatureSourceSchema = z.enum(TEMPERATURE_SOURCE_VALUES);

/**
 * Which scale a temperature is shown in. Storage is always Celsius; this decides presentation only.
 * Held apart from unit_system, which governs length, area and volume, because they are independent
 * account settings: mixing feet with Celsius is the normal Canadian reading and one combined
 * setting cannot express it.
 */
export const TEMPERATURE_UNIT_VALUES = ['celsius', 'fahrenheit'] as const;

export type TemperatureUnit = (typeof TEMPERATURE_UNIT_VALUES)[number];

export const temperatureUnitSchema = z.enum(TEMPERATURE_UNIT_VALUES);

/**
 * How often the amount of time a gardener stated comes round. It is the third part of a time
 * investment, beside the amount and the unit, and it is what turns thirty minutes into a rate the
 * planner can reason with rather than a quantity with no span under it. Ordered, shortest span
 * first, because the set runs from a day to a year and every surface that offers it draws them in
 * that order.
 */
export const TIME_PERIOD_VALUES = ['day', 'week', 'every_two_weeks', 'month', 'year'] as const;

export type TimePeriod = (typeof TIME_PERIOD_VALUES)[number];

export const timePeriodSchema = z.enum(TIME_PERIOD_VALUES);

/**
 * The unit an amount of gardening time is stated in. It is one third of what a gardener says about
 * their time investment, the other two being the amount itself and the period it comes round on,
 * and it decides what the number dial counts rather than how long the whole span is. Ordered,
 * shortest first, because the two are one quantity at two scales and every surface that offers both
 * draws them in that order.
 */
export const TIME_UNIT_VALUES = ['minute', 'hour'] as const;

export type TimeUnit = (typeof TIME_UNIT_VALUES)[number];

export const timeUnitSchema = z.enum(TIME_UNIT_VALUES);

/**
 * Which system a length, an area or a volume is shown in. Storage is always metric; this decides
 * presentation only, which is why no curated record ever carries an imperial number. Temperature is
 * a separate setting, temperature_unit, because the two are chosen independently: a Canadian
 * gardener routinely reads feet and Celsius together.
 */
export const UNIT_SYSTEM_VALUES = ['metric', 'imperial'] as const;

export type UnitSystem = (typeof UNIT_SYSTEM_VALUES)[number];

export const unitSystemSchema = z.enum(UNIT_SYSTEM_VALUES);

/**
 * How much it costs to miss the task. An integer enumeration on a fixed five-point scale, because
 * urgency gates notification and a sixth level would silently escape the notification budget.
 */
export const URGENCY_VALUES = [1, 2, 3, 4, 5] as const;

export type Urgency = (typeof URGENCY_VALUES)[number];

export const urgencySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/**
 * Coarse water demand, used for recommendation and for the container watering cadence. The actual
 * volume is a number in the record and is range-checked, not enumerated, because a magnitude is not
 * a vocabulary.
 */
export const WATER_NEED_VALUES = ['low', 'moderate', 'high'] as const;

export type WaterNeed = (typeof WATER_NEED_VALUES)[number];

export const waterNeedSchema = z.enum(WATER_NEED_VALUES);

/**
 * Where an observation came from. The user's answer overrides the grid for their own space, which
 * is how the product closes the micro-climate gap without turning the user into a data-entry clerk.
 */
export const WEATHER_OBSERVATION_SOURCE_VALUES = ['grid', 'user_confirmed'] as const;

export type WeatherObservationSource = (typeof WEATHER_OBSERVATION_SOURCE_VALUES)[number];

export const weatherObservationSourceSchema = z.enum(WEATHER_OBSERVATION_SOURCE_VALUES);

/**
 * How much time the gardener has in a week, as a band. No screen asks it any more: setup and
 * settings both ask the amount, the unit and the period with the same control, which is what a
 * profile has held since 12 September 2026, and nothing downstream reads the band. It stays as the
 * way in for a simulated season run from the command line, and for reading back a band a phone
 * stored before the question changed. The minutes a week it comes to are the only input that
 * governs how many jobs the generator may hand one person in a week, and it never decides what they
 * can grow. Ordered, low to high, because an unanswered question falls to the lowest band.
 */
export const WEEKLY_TIME_BUDGET_VALUES = [
  'ten_minutes',
  'thirty_minutes',
  'one_hour',
  'two_hours',
  'hour_plus',
] as const;

export type WeeklyTimeBudget = (typeof WEEKLY_TIME_BUDGET_VALUES)[number];

export const weeklyTimeBudgetSchema = z.enum(WEEKLY_TIME_BUDGET_VALUES);

/**
 * Where a hardiness zone came from. Ordered by authority. An official map beats a derived value
 * wherever one exists, because a reanalysis grid cannot see an urban heat island and runs about
 * half a zone cold.
 */
export const ZONE_SOURCE_VALUES = ['usda_phzm', 'nrcan', 'derived'] as const;

export type ZoneSource = (typeof ZONE_SOURCE_VALUES)[number];

export const zoneSourceSchema = z.enum(ZONE_SOURCE_VALUES);

/**
 * Every enumeration, keyed by name.
 *
 * The cross-crop consistency linter reads this to check that every declared
 * value is either used by a record or carries a written reserved note.
 */
export const ENUM_DEFINITIONS: Readonly<Record<string, EnumDefinition>> = {
  agent_key_owner: {
    name: 'agent_key_owner',
    scope: 'database',
    valueType: 'string',
    postgresType: 'agent_key_owner',
    ordered: false,
    summary:
      'Who paid for a model call. One column, recorded from the first run, because it is the difference between "this call cost four tenths of a cent" and "this call cost four tenths of a cent and the user paid for it".',
    values: [
      {
        value: 'platform',
        rationale: 'Trellis supplied the credential and Trellis pays.',
        reserved: null,
      },
      {
        value: 'user',
        rationale: 'The user supplied their own key and pays their provider directly.',
        reserved:
          'Declared and unused. Bring-your-own-model stays a design constraint for the MVP; the column that makes it cheap later is built now.',
      },
    ],
  },
  auth_provider: {
    name: 'auth_provider',
    scope: 'database',
    valueType: 'string',
    postgresType: 'auth_provider',
    ordered: false,
    summary:
      'Which provider created the account. The first provider is sticky and the sign-in screen tells a returning user which one they used, so this is a column from the first user onward rather than a later feature.',
    values: [
      {
        value: 'google',
        rationale: 'Google native sign-in. The only provider in the MVP.',
        reserved: null,
      },
      {
        value: 'apple',
        rationale:
          'Sign in with Apple. Required alongside Google at store submission, and deferred until then.',
        reserved: 'Declared and unused until store submission.',
      },
    ],
  },
  capability_tier: {
    name: 'capability_tier',
    scope: 'database',
    valueType: 'string',
    postgresType: 'capability_tier',
    ordered: true,
    summary:
      'The minimum capability contract a purpose needs. The routing key is the tier and never the model, so which model serves a tier is registry data.',
    values: [
      {
        value: 'full',
        rationale:
          'A JSON Schema constrains the response and enum, const and additionalProperties false are all honoured. Required wherever a verdict is consumed by code.',
        reserved: null,
      },
      {
        value: 'reduced',
        rationale:
          'Free-form text with a usage report. Sufficient where the output is one sentence into one template slot and is checked afterwards. A reduced-tier model is never allowed to serve a full-tier purpose.',
        reserved: null,
      },
    ],
  },
  confidence: {
    name: 'confidence',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'confidence',
    ordered: true,
    summary:
      'How well supported a field group is. This enumeration has teeth: no task ever cites a `low` field. Watering a `low` crop falls back to the general vegetable band instead. It is the mechanism behind the rule that silence is always safe and invention never is.',
    values: [
      {
        value: 'high',
        rationale:
          'Three or more agreeing sources, at least one tier 1, and a narrow range. Tasks generate normally.',
        reserved: null,
      },
      {
        value: 'medium',
        rationale:
          'Two sources, or a wide range, or an unresolved tier-2 conflict. Tasks generate and the copy widens.',
        reserved: null,
      },
      {
        value: 'low',
        rationale:
          'One source, an unresolved conflict, or a value the curator is unsure of. The validator rejects any candidate whose justification cites a field group at this level, so no task is ever written from it.',
        reserved: null,
      },
    ],
  },
  conflict_resolution: {
    name: 'conflict_resolution',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'conflict_resolution',
    ordered: false,
    summary:
      'How a disagreement between sources was settled. Recorded rather than erased, so the next curation pass does not re-litigate it and so a user asking why gets a real answer.',
    values: [
      {
        value: 'higher_tier_won',
        rationale: 'A tier 1 value beat a lower-tier one. The first rule in priority order.',
        reserved: null,
      },
      {
        value: 'widened_range',
        rationale:
          'Two sources within a tier disagreed and the record now covers both. Never averaged: nobody said the midpoint, and stating it would be generating plant data.',
        reserved: null,
      },
      {
        value: 'regional_override',
        rationale:
          'The disagreement tracked geography and is therefore not a conflict. Keyed on a `region_scope`.',
        reserved:
          'Declared and unused. Every override list is empty at launch, and the first regional split is expected when the crop set reaches Canada.',
      },
      {
        value: 'unresolved',
        rationale:
          "Genuinely unsettled. Lowers the field group's confidence, which is what makes recording it safe rather than merely honest.",
        reserved: null,
      },
    ],
  },
  container_depth_band: {
    name: 'container_depth_band',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'container_depth_band',
    ordered: false,
    summary:
      'How deep a gardener said a container is, as the banded answers the soil depth question offers. It is the answer itself, and the centimetre figure on the container is derived from it, so a correction to the derivation re-derives every row rather than guessing which band produced a stored number. Each unit system has its own five, declared shallowest first, because the boundaries are chosen per system rather than converted; the two runs are not comparable with each other, which is why the whole vocabulary is unordered. The figure each band means lives with the boundaries, in DEPTH_BANDS in @trellis/domain.',
    values: [
      {
        value: 'under-10cm',
        rationale:
          'Nothing to ten centimetres, metric. Closed at the bottom because no container is shallower than nothing, so it is planned at its middle.',
        reserved: null,
      },
      {
        value: '10cm-20cm',
        rationale:
          'Ten to twenty centimetres, metric. The rounded form of the four to eight inch band, whose own middle is the six inches the catalogue decides on.',
        reserved: null,
      },
      {
        value: '20cm-30cm',
        rationale:
          'Twenty to thirty centimetres, metric. The rounded form of the eight to twelve inch band, whose middle is the ten inches the catalogue decides on.',
        reserved: null,
      },
      {
        value: '30cm-60cm',
        rationale:
          'Thirty to sixty centimetres, metric. The rounded form of the twelve to twenty-four inch band, which is the deepest decision point curation has.',
        reserved: null,
      },
      {
        value: 'over-60cm',
        rationale:
          'Deeper than sixty centimetres, metric. Open at the top and therefore planned at its floor, which is the least the gardener can have meant.',
        reserved: null,
      },
      {
        value: 'under-4in',
        rationale:
          "Nothing to four inches, imperial. Four inches is the shallowest rooting depth any curated crop record asks for, from NC State's own Table 18-1.",
        reserved: null,
      },
      {
        value: '4in-8in',
        rationale:
          'Four to eight inches, imperial. Its middle is six inches, which is a decision point the catalogue holds and a band boundary cannot carry.',
        reserved: null,
      },
      {
        value: '8in-12in',
        rationale:
          'Eight to twelve inches, imperial. Its middle is ten inches, which is a decision point the catalogue holds and a band boundary cannot carry.',
        reserved: null,
      },
      {
        value: '12in-24in',
        rationale:
          "Twelve to twenty-four inches, imperial. Twenty-four inches is what the cantaloupe and the watermelon ask for, and is the catalogue's deepest.",
        reserved: null,
      },
      {
        value: 'over-24in',
        rationale:
          'Deeper than twenty-four inches, imperial. Open at the top and therefore planned at its floor, which is the least the gardener can have meant.',
        reserved: null,
      },
    ],
  },
  container_kind: {
    name: 'container_kind',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'container_kind',
    ordered: false,
    summary:
      "What the plants are growing in, at the only grain a gardener can answer without being taught the vocabulary first. Shared between the crop record's `container_kinds` allow-list and the `containers.kind` column, so a crop cannot declare suitability for something a user cannot own.",
    values: [
      {
        value: 'container',
        rationale:
          'Anything a plant sits in: a pot, a tub, a bag, a tray. Finite on every side and filled rather than dug, so the depth the gardener states is the figure every rooting check reads.',
        reserved: null,
      },
      {
        value: 'plot',
        rationale:
          'Ground a plant goes into: open soil, or a raised bed standing on it. Worked in place rather than filled, and measured by growing area rather than counted.',
        reserved: null,
      },
    ],
  },
  container_length_band: {
    name: 'container_length_band',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'container_length_band',
    ordered: false,
    summary:
      'How long or how wide a gardener said a bed is, as the banded answers both questions offer. One vocabulary rather than two, because the two questions are asked from the same table: a bed narrower than a metre and a bed shorter than a metre are the same answer about a different side. It is the answer itself, and the centimetre figure on the container is derived from it, so a correction to the derivation re-derives every row rather than guessing which band produced a stored number. Each unit system has its own four, declared shortest first, because the boundaries are whole feet rather than the metric ones converted; the two runs are not comparable with each other, which is why the whole vocabulary is unordered. The figure each band means lives with the boundaries, in LENGTH_BANDS in @trellis/domain.',
    values: [
      {
        value: 'under-1m',
        rationale:
          'Nothing to one metre, metric. Closed at the bottom because no bed is shorter than nothing, so it is planned at its middle like any closed band.',
        reserved: null,
      },
      {
        value: '1m-2m',
        rationale:
          'One to two metres, metric. The commonest raised bed on either side, and a boundary a gardener can stand beside and judge without measuring.',
        reserved: null,
      },
      {
        value: '2m-4m',
        rationale:
          'Two to four metres, metric. The band a long bed or a short row of open ground lands in, and the last one closed at both ends.',
        reserved: null,
      },
      {
        value: 'over-4m',
        rationale:
          'Longer than four metres, metric. Open at the top and therefore planned at its floor, which is the least the gardener can have meant.',
        reserved: null,
      },
      {
        value: 'under-3ft',
        rationale:
          'Nothing to three feet, imperial. Whole feet rather than the metric boundary converted, because three feet three inches is not an answer.',
        reserved: null,
      },
      {
        value: '3ft-6ft',
        rationale:
          'Three to six feet, imperial. The nearest whole feet to the one and two metre boundaries, and both are lengths a gardener has a picture of.',
        reserved: null,
      },
      {
        value: '6ft-12ft',
        rationale:
          'Six to twelve feet, imperial. The nearest whole feet to the four metre boundary, and the last band closed at both ends on this side.',
        reserved: null,
      },
      {
        value: 'over-12ft',
        rationale:
          'Longer than twelve feet, imperial. Open at the top and therefore planned at its floor, which is the least the gardener can have meant.',
        reserved: null,
      },
    ],
  },
  container_material: {
    name: 'container_material',
    scope: 'database',
    valueType: 'string',
    postgresType: 'container_material',
    ordered: false,
    summary:
      'What a container is made of, asked once the gardener has said they have a container rather than a plot. Null is a real answer and means nobody has said, which is not a default: the question offers a way to skip it and a skipped answer is recorded as skipped.',
    values: [
      {
        value: 'terracotta',
        rationale: 'Fired clay, left unglazed, so the wall itself passes water and air.',
        reserved: null,
      },
      {
        value: 'plastic',
        rationale: 'A moulded wall that passes nothing, from a thin repurposed tub to a rigid pot.',
        reserved: null,
      },
      {
        value: 'wood',
        rationale:
          'Sawn boards, which is what a raised bed and a built planter usually have for sides.',
        reserved: null,
      },
      {
        value: 'fabric',
        rationale: 'A woven or felted bag, open on every side and collapsible when it is empty.',
        reserved: null,
      },
      {
        value: 'metal',
        rationale: 'Sheet steel or a galvanised trough, passing nothing and quick to take the sun.',
        reserved: null,
      },
    ],
  },
  container_type: {
    name: 'container_type',
    scope: 'database',
    valueType: 'string',
    postgresType: 'container_type',
    ordered: false,
    summary:
      'What the gardener would call the thing they grow in, asked once they have said which kind it is. A label and nothing more: nothing branches on it, nothing filters on it and no task reads it, so the kind, the depth, the material and the fill still carry every difference. Null means nobody has said, which is not a default. `decisions/0031` says what this rules out.',
    values: [
      {
        value: 'pot',
        rationale:
          'A container. One vessel with one plant or a few, the word most gardeners start with.',
        reserved: null,
      },
      {
        value: 'tub',
        rationale: 'A container. Wider and deeper than a pot, a trough or a half barrel included.',
        reserved: null,
      },
      {
        value: 'tray',
        rationale: 'A container. Shallow and flat, where seeds and small leaves are grown.',
        reserved: null,
      },
      {
        value: 'grow_bag',
        rationale: 'A container. A sack filled with mix, planted where it lies or stood upright.',
        reserved: null,
      },
      { value: 'ground', rationale: 'A plot. Open soil, dug where it is.', reserved: null },
      {
        value: 'raised_bed',
        rationale:
          'A plot. Ground with sides built round it. It came back as a type after `container_kind` collapsed it into `plot`, because a gardener with one looks for the word; `already_filled` carries the one real difference.',
        reserved: null,
      },
    ],
  },
  correction_blast_radius: {
    name: 'correction_blast_radius',
    scope: 'database',
    valueType: 'string',
    postgresType: 'correction_blast_radius',
    ordered: true,
    summary:
      'How far a wrong crop fact reaches. This is what triage sorts on, because one report of a wrong frost tolerance outranks twenty reports of a wrong mature height.',
    values: [
      {
        value: 'cosmetic',
        rationale: 'Wrong but harmless. A mature height that is out by a few centimetres.',
        reserved: null,
      },
      {
        value: 'single_planting',
        rationale:
          'Affects one plant in one space, usually because a value is wrong only for that cultivar.',
        reserved: null,
      },
      {
        value: 'single_space',
        rationale:
          'Affects everything in one space, such as a wrong container-depth minimum for one bed.',
        reserved: null,
      },
      {
        value: 'zone_wide',
        rationale:
          'Affects every user in a hardiness zone. A wrong sowing window relative to last frost.',
        reserved: null,
      },
      {
        value: 'all_users',
        rationale:
          'Affects everyone who grows the crop. A wrong frost tolerance or a wrong edibility fact, which is the failure that guardrails aimed at the model would all have passed.',
        reserved: null,
      },
    ],
  },
  crop_category: {
    name: 'crop_category',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'crop_category',
    ordered: false,
    summary:
      'What the plant is grown for. This is the axis that lets the recommendation balance a first garden, and the axis that keeps fruit and ornamentals a data change rather than a rewrite.',
    values: [
      {
        value: 'vegetable_leaf',
        rationale: 'The harvested part is foliage. Lettuce, rocket, chard, microgreens.',
        reserved: null,
      },
      {
        value: 'vegetable_root',
        rationale: 'The harvested part is below ground. Radish, carrot, beetroot.',
        reserved: null,
      },
      {
        value: 'vegetable_fruit',
        rationale:
          'The harvested part is the botanical fruit of a non-legume. Tomato, chilli, courgette. Separate from `legume` because the nitrogen and support models differ.',
        reserved: null,
      },
      {
        value: 'legume',
        rationale: 'Fabaceae grown for pods or seeds. Bush bean, pea.',
        reserved: null,
      },
      {
        value: 'herb',
        rationale:
          'Grown in small quantity for flavour, and picked continuously rather than harvested once.',
        reserved: null,
      },
      {
        value: 'flowering_annual',
        rationale:
          'Grown for flowers and raised from seed on a frost-anchored calendar. The seven flowers admitted to v1.',
        reserved: null,
      },
      {
        value: 'soft_fruit',
        rationale:
          'Perennial fruit on canes, bushes or runners. Distinct from `tree_fruit` because it fruits in years two or three rather than years three to five.',
        reserved:
          'Declared for strawberry in crop tier 3 and for the wider soft-fruit pass after v1.',
      },
      {
        value: 'tree_fruit',
        rationale:
          'Perennial fruit on a woody framework, with a multi-year establishment phase and a chill-hour requirement.',
        reserved: 'Declared for the post-v1 fruit pass. Nothing in v1 uses it.',
      },
      {
        value: 'ornamental',
        rationale:
          'Grown for appearance and not eaten, and not an annual raised from seed. Distinct from `flowering_annual` because the question becomes winter survival rather than sowing date.',
        reserved: 'Declared for the post-v1 ornamental pass. Nothing in v1 uses it.',
      },
    ],
  },
  crop_correction_status: {
    name: 'crop_correction_status',
    scope: 'database',
    valueType: 'string',
    postgresType: 'crop_correction_status',
    ordered: false,
    summary:
      'Where a reported data problem has got to. Triage is by blast radius, not by report count.',
    values: [
      {
        value: 'reported',
        rationale: 'Someone tapped the report control. Nobody has looked yet.',
        reserved: null,
      },
      {
        value: 'triaged',
        rationale: 'A blast radius has been assigned and it is queued.',
        reserved: null,
      },
      {
        value: 'fixed',
        rationale: 'The record was corrected and its version bumped. The task was never edited.',
        reserved: null,
      },
      {
        value: 'declined',
        rationale:
          'The record was checked and is right. Recorded so the same report does not reopen forever.',
        reserved: null,
      },
    ],
  },
  crop_family: {
    name: 'crop_family',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'crop_family',
    ordered: false,
    summary:
      'The practical rotation and pest family, which is the botanical family where the two agree. It drives the cross-crop consistency linter.',
    values: [
      {
        value: 'brassica',
        rationale:
          'Brassicaceae. Radish, rocket, pak choi, mustard, kale. Shares flea beetle and club root.',
        reserved: null,
      },
      {
        value: 'solanaceae',
        rationale:
          'Tomato, chilli, sweet pepper, potato. Shares blight and a warm-soil requirement.',
        reserved: null,
      },
      {
        value: 'fabaceae',
        rationale: 'Bean and pea. Fixes nitrogen, which changes the feeding rule.',
        reserved: null,
      },
      {
        value: 'apiaceae',
        rationale: 'Carrot, parsley, coriander, dill. Shares carrot fly.',
        reserved: null,
      },
      {
        value: 'asteraceae',
        rationale: 'Lettuce, calendula, cosmos, sunflower, zinnia.',
        reserved: null,
      },
      { value: 'amaranthaceae', rationale: 'Beetroot, chard, spinach.', reserved: null },
      {
        value: 'cucurbit',
        rationale:
          'Courgette, cucumber. Kept as the common name rather than Cucurbitaceae because it is the term a curator will search for.',
        reserved: null,
      },
      { value: 'allium', rationale: 'Spring onion, chives, garlic, bulb onion.', reserved: null },
      {
        value: 'lamiaceae',
        rationale: 'Basil, mint, thyme, oregano, sage, rosemary.',
        reserved: null,
      },
      {
        value: 'poaceae',
        rationale: 'True grasses. Sweetcorn is the only member the crop set is likely to carry.',
        reserved: null,
      },
      {
        value: 'rosaceae',
        rationale: 'Strawberry, raspberry, apple, cherry.',
        reserved: 'Declared for strawberry in crop tier 3 and the post-v1 fruit pass.',
      },
      {
        value: 'ericaceae',
        rationale:
          'Blueberry. Kept separate because its soil pH requirement is unlike anything else in the set.',
        reserved: 'Declared for the post-v1 fruit pass.',
      },
      {
        value: 'other',
        rationale:
          'Families with a single member in the crop set. Nasturtium is the first and so far the only one: Tropaeolaceae carries no other crop the product would ever offer, so a value of its own would be a vocabulary entry with one member for good. The linter skips cross-crop family comparison for this value rather than comparing unrelated plants.',
        reserved: null,
      },
    ],
  },
  daylength_sensitivity: {
    name: 'daylength_sensitivity',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'daylength_sensitivity',
    ordered: false,
    summary:
      "Whether the crop's development is triggered by photoperiod, which is the one case where a frost-anchored calendar is not enough and a latitude rule is needed as well.",
    values: [
      {
        value: 'day_neutral',
        rationale: 'Photoperiod does not gate development. Everything in v1.',
        reserved: null,
      },
      {
        value: 'long_day',
        rationale:
          'Bulbs or flowers as days lengthen past a threshold. Bulb onion, spinach bolting.',
        reserved: null,
      },
      {
        value: 'short_day',
        rationale: 'Bulbs or flowers as days shorten. Southern bulb onion types, and celosia.',
        reserved: null,
      },
      {
        value: 'intermediate',
        rationale:
          'Needs a middle band rather than a long or short day. Kept separate because an intermediate onion planted on a long-day rule fails silently.',
        reserved: 'Declared for crop tier 3.',
      },
    ],
  },
  days_to_maturity_basis: {
    name: 'days_to_maturity_basis',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'days_to_maturity_basis',
    ordered: false,
    summary:
      'What `days_to_maturity` is counted from. Seed houses and extension services count from different events for the same crop, so recording the basis is the difference between a usable number and a misleading one.',
    values: [
      {
        value: 'sowing',
        rationale: 'Counted from the day the seed goes in. The usual basis for direct-sown crops.',
        reserved: null,
      },
      {
        value: 'transplant',
        rationale:
          'Counted from the day the plant goes into its final position. The usual basis for tomato and pepper, and the reason a 70-day tomato is not ready 70 days after sowing.',
        reserved: null,
      },
      {
        value: 'last_frost',
        rationale:
          'Counted from the local last-frost date, used where a source anchors to the season rather than to an act.',
        reserved: 'Declared for crop tiers 2 and 3.',
      },
      {
        value: 'bud_break',
        rationale:
          'Counted from the spring resumption of growth, which is the perennial analogue of sowing.',
        reserved: 'Declared for the post-v1 perennial and fruit pass.',
      },
      {
        value: 'planting_year',
        rationale:
          'There is no days-to-maturity at all: the crop is measured in years to first harvest. Distinct from every other value because the unit changes.',
        reserved: 'Declared for the post-v1 perennial and fruit pass.',
      },
    ],
  },
  diary_entry_kind: {
    name: 'diary_entry_kind',
    scope: 'database',
    valueType: 'string',
    postgresType: 'diary_entry_kind',
    ordered: false,
    summary:
      'What a diary entry is about. The diary is written rather than derived, so that correcting a crop record cannot retroactively change what the user was told.',
    values: [
      {
        value: 'task_released',
        rationale: 'A task was issued, so the timeline shows what was asked and when.',
        reserved: null,
      },
      { value: 'task_completed', rationale: 'The user did something.', reserved: null },
      {
        value: 'task_cancelled',
        rationale: 'The engine or the curator withdrew a task, and the entry carries why.',
        reserved: null,
      },
      {
        value: 'task_expired',
        rationale:
          'A window closed. Where the actor is the engine this is an assumption and the entry says so and invites correction.',
        reserved: null,
      },
      {
        value: 'stage_change',
        rationale: 'A planting moved along the stage spine.',
        reserved: null,
      },
      {
        value: 'weather_event',
        rationale: 'Something happened outside that nobody was asked to act on.',
        reserved: null,
      },
      {
        value: 'engine_assumption',
        rationale:
          'The engine concluded something without being told. Kept separate from `task_expired` because an assumption can also be made about a stage or a watering that no task covered.',
        reserved: null,
      },
      {
        value: 'crop_correction',
        rationale: 'A curated record changed, and tasks written before then used the old value.',
        reserved: null,
      },
      {
        value: 'user_note',
        rationale:
          'The user wrote something themselves. The one user-authored entry kind, and therefore the prompt-injection surface.',
        reserved: null,
      },
    ],
  },
  difficulty: {
    name: 'difficulty',
    scope: 'crop',
    valueType: 'integer',
    postgresType: null,
    ordered: true,
    summary:
      'How hard the crop is for someone who has never gardened, on a fixed five-point scale. An integer enumeration rather than a free scale, so a 6 is a bug rather than a harder crop.',
    values: [
      {
        value: 1,
        rationale:
          'Almost unkillable. Germinates readily, tolerates neglect, forgives wrong timing. Radish, chives.',
        reserved: null,
      },
      {
        value: 2,
        rationale:
          'Easy, with one thing to get right. Lettuce needs thinning, rocket bolts if left.',
        reserved: null,
      },
      {
        value: 3,
        rationale:
          'Several steps that each have to happen. Cherry tomato: sow indoors, pot on, harden off, transplant, support, pinch.',
        reserved: null,
      },
      {
        value: 4,
        rationale:
          'Needs judgement or conditions a beginner may not have. Cucumber under cover, chilli in a short season.',
        reserved: null,
      },
      {
        value: 5,
        rationale:
          'Reliably fails without experience or equipment. Nothing recommended to a beginner carries this.',
        reserved: 'Declared so the scale is complete and closed. Nothing in v1 uses it.',
      },
    ],
  },
  exposure: {
    name: 'exposure',
    scope: 'database',
    valueType: 'string',
    postgresType: 'exposure',
    ordered: false,
    summary:
      'What the growing space is exposed to. This value gates which task families fire at all, so the three exposures share one pipeline rather than forking it.',
    values: [
      {
        value: 'outdoor',
        rationale: 'Open to weather. Joins the frost, rain and forecast-driven watering rules.',
        reserved: null,
      },
      {
        value: 'greenhouse',
        rationale:
          'Under cover, joined to the weather tables but reading them differently. Its heating decides which calendar it keeps: decisions/0042. An unheated structure gives no frost protection at dawn and can overheat by an amount nobody can predict.',
        reserved: null,
      },
      {
        value: 'indoor',
        rationale:
          'Inside a dwelling. Never joins the weather tables at all, so it has no frost, no rain and no forecast-driven watering.',
        reserved: null,
      },
    ],
  },
  flower_sex: {
    name: 'flower_sex',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'flower_sex',
    ordered: false,
    summary:
      "What a single flower carries. The crop record lists every kind of flower the plant opens, in the order a gardener first sees them, which is why the vocabulary describes one flower rather than the whole plant. A crop that opens one kind lists one value and a crop that opens both lists both. The failure it exists to prevent is a beginner watching a cucurbit's opening flush of male flowers drop and concluding the plant has failed, when nothing is wrong and the female flowers have simply not opened yet.",
    values: [
      {
        value: 'perfect',
        rationale:
          'One flower carries both the stamens and the stigma, so any open flower can set fruit on its own and every flower a gardener sees is a potential harvest. Tomato, radish, basil, bean.',
        reserved: null,
      },
      {
        value: 'male',
        rationale:
          'Stamens only. It sheds pollen and falls, and it never becomes fruit. Kept apart from `perfect` because the two look alike to a beginner and only one of them is worth waiting on.',
        reserved: null,
      },
      {
        value: 'female',
        rationale:
          'A stigma and an ovary, which is the small fruit already formed behind the petals. It sets only once pollen reaches it from a male flower, which is what makes pollination a real failure mode for a crop that carries this.',
        reserved: null,
      },
    ],
  },
  frost_band: {
    name: 'frost_band',
    scope: 'engine',
    valueType: 'string',
    postgresType: null,
    ordered: true,
    summary:
      'How likely frost is, as a band rather than a raw probability. Both frost providers produce a probability and this band is derived from it in exactly one place, so moving from the multi-model fallback to the 50-member ensemble changes a threshold table here. It takes more than that elsewhere: the ensemble reading needs a fetch nobody has written, and changing the table without it grades the four-model reading down and withholds the frost card. decisions/0006.',
    values: [
      {
        value: 'none',
        rationale: 'Nothing sees frost. No task and no window change.',
        reserved: null,
      },
      {
        value: 'watch',
        rationale:
          'A small minority sees frost. Narrow or hold a sowing window silently, and issue no task. Unreachable on the multi-model fallback, because four members cannot express a share between zero and a quarter. That is the documented cost of the free tier and not a bug.',
        reserved: null,
      },
      {
        value: 'elevated',
        rationale:
          'Some see frost. A protection task, urgency 4 on a tender crop and 3 otherwise, carried by the daily digest.',
        reserved: null,
      },
      {
        value: 'high',
        rationale:
          'Most see frost. A protection task at urgency 5, which is the one thing allowed to interrupt.',
        reserved: null,
      },
    ],
  },
  frost_probability_resolution: {
    name: 'frost_probability_resolution',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'frost_probability_resolution',
    ordered: true,
    summary:
      'How a frost probability was computed, which is what selects the band threshold table. Recorded on every forecast day so the engine can never compare a quantised share against a threshold meant for a continuous one.',
    values: [
      {
        value: 'multi_model',
        rationale:
          'The share of four independent national models below freezing. Available on the Open-Meteo free tier. Quantises probability to 0, 25, 50, 75 and 100 percent, so it supports three bands and not four.',
        reserved: null,
      },
      {
        value: 'ensemble',
        rationale:
          'The share of the 50-member ECMWF ensemble below freezing. Resolves about 2 percent and supports every band. Nothing produces it: the fetch is not written and the endpoint it would call needs a paid Open-Meteo plan, so it takes both a purchase and code. Naming it in the environment is refused until that code exists. decisions/0006.',
        reserved: null,
      },
      {
        value: 'observed',
        rationale:
          'Not a forecast at all. A reanalysis archive reports what the temperature actually was, so the probability is 0 or 1 and the member count is 1. The value exists because a recorded past day replayed as a stand-in must never be mistaken for a forecast, and because the band table has to be able to say what an observed frost maps to.',
        reserved: null,
      },
    ],
  },
  frost_tolerance: {
    name: 'frost_tolerance',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'frost_tolerance',
    ordered: true,
    summary:
      'How much frost the plant survives during a growing season. Ordered from most to least tolerant so the consistency linter can compare within a family. This is not winter hardiness: that question lives in the `perennial` group and is a different field with different data.',
    values: [
      {
        value: 'very_hardy',
        rationale: 'Survives a hard freeze in the open and often overwinters. Kale, garlic.',
        reserved: null,
      },
      {
        value: 'hardy',
        rationale: 'Survives light to moderate frost undamaged. Radish, spring onion, chives.',
        reserved: null,
      },
      {
        value: 'half_hardy',
        rationale:
          'Survives a light air frost but is checked by it. Distinct from `hardy` because the engine still issues protection at the high frost band for this value and does not for `hardy`.',
        reserved: null,
      },
      {
        value: 'tender',
        rationale: 'Damaged at or slightly above 0 C. Tomato, bean, marigold.',
        reserved: null,
      },
      {
        value: 'very_tender',
        rationale:
          'Damaged well above freezing, in the 8 to 12 C range. Basil is the v1 example and the reason this value is not merged into `tender`: basil blackens at temperatures a tomato shrugs off.',
        reserved: null,
      },
    ],
  },
  greenhouse_heating: {
    name: 'greenhouse_heating',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_heating',
    ordered: true,
    summary:
      'What heating the greenhouse has. It decides which calendar the greenhouse keeps: decisions/0042.',
    values: [
      {
        value: 'none',
        rationale:
          'Unheated. Keeps the outdoor frost dates moved about two weeks outward at each end. An unheated structure loses heat to a clear sky all night, so it gets no frost offset on a frost night.',
        reserved: null,
      },
      {
        value: 'frost_free_heater',
        rationale:
          'A heater that keeps the frost out. Timed all year, as indoors. Setup records this when the gardener says the greenhouse is heated.',
        reserved: null,
      },
      {
        value: 'thermostatic_heater',
        rationale: 'A heater held at a chosen temperature. Timed all year, as indoors.',
        reserved: null,
      },
    ],
  },
  greenhouse_reading_kind: {
    name: 'greenhouse_reading_kind',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_reading_kind',
    ordered: false,
    summary:
      'What quantity a greenhouse reading carries. One row per quantity, so a min-max thermometer produces two rows.',
    values: [
      {
        value: 'air_temp_min',
        rationale:
          'The lowest the interior reached since the instrument was reset. What the frost and damage rules need.',
        reserved: null,
      },
      {
        value: 'air_temp_max',
        rationale: 'The highest it reached. What the ventilation rule needs.',
        reserved: null,
      },
      {
        value: 'air_temp_current',
        rationale: 'The reading right now, which is all a plain thermometer can give.',
        reserved: null,
      },
      {
        value: 'relative_humidity',
        rationale: 'Interior relative humidity, observable only with a hygrometer.',
        reserved: null,
      },
    ],
  },
  greenhouse_reading_source: {
    name: 'greenhouse_reading_source',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_reading_source',
    ordered: false,
    summary:
      'Who supplied a greenhouse reading. Both doors exist from record one so that adding sensors changes nothing downstream.',
    values: [
      {
        value: 'user_reported',
        rationale:
          'The user read an instrument and typed the number. Being the eyes, which the prime directive asks of them.',
        reserved: null,
      },
      {
        value: 'sensor',
        rationale: 'A connected device reported it.',
        reserved: 'Declared and unused. Sensors are explicitly later.',
      },
    ],
  },
  greenhouse_shading: {
    name: 'greenhouse_shading',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_shading',
    ordered: true,
    summary:
      'What reduces incoming solar gain, which raises the outdoor temperature at which an excursion becomes likely.',
    values: [
      {
        value: 'none',
        rationale: 'Unshaded, so the full solar gain reaches the plants.',
        reserved: null,
      },
      {
        value: 'shade_paint',
        rationale: 'Seasonal wash on the glazing. In place for months, not adjustable day to day.',
        reserved: null,
      },
      {
        value: 'shade_cloth',
        rationale: 'Mesh that can be put up and taken down, so it is adjustable within a season.',
        reserved: null,
      },
      {
        value: 'automatic',
        rationale: 'Blinds or screens that respond on their own.',
        reserved: null,
      },
    ],
  },
  greenhouse_structure: {
    name: 'greenhouse_structure',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_structure',
    ordered: false,
    summary:
      'What kind of structure the greenhouse is. User-supplied at space creation, which is deterministic context the vision explicitly permits.',
    values: [
      {
        value: 'freestanding_glass',
        rationale:
          'Glazed on all sides with glass. High light transmission, poor insulation, fastest to overheat.',
        reserved: null,
      },
      {
        value: 'freestanding_polycarbonate',
        rationale:
          'Twin or triple-wall plastic sheet. Better insulated and more diffuse than glass, which is why it is not merged with the glass value.',
        reserved: null,
      },
      {
        value: 'polytunnel',
        rationale:
          'Single-skin film over hoops. Large volume, poorest insulation, vents at the ends only.',
        reserved: null,
      },
      {
        value: 'lean_to',
        rationale:
          'Glazed structure against a house wall. The wall is thermal mass, so it holds heat overnight in a way freestanding structures do not.',
        reserved: null,
      },
      {
        value: 'cold_frame',
        rationale:
          'A low unheated box with a lid. Small volume, so it heats and cools far faster than anything else here.',
        reserved: null,
      },
      {
        value: 'window_greenhouse',
        rationale:
          'A small glazed box on a window. Effectively indoor light with outdoor temperature swings.',
        reserved: null,
      },
    ],
  },
  greenhouse_thermometer: {
    name: 'greenhouse_thermometer',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_thermometer',
    ordered: true,
    summary:
      'What instrument is in the greenhouse. The interior temperature is the one quantity the app cannot derive from anything, so this field decides whether the engine can ever know it.',
    values: [
      {
        value: 'none',
        rationale:
          'Nothing to read. The engine runs conservatively and says so once, and never nags about equipment the user has not bought.',
        reserved: null,
      },
      {
        value: 'min_max_thermometer',
        rationale:
          'Records the extremes since it was last reset, which is exactly the pair the condition rules need.',
        reserved: null,
      },
      {
        value: 'digital_hygrometer',
        rationale:
          'Temperature and relative humidity. The only instrument that makes the humidity band observable.',
        reserved: null,
      },
      {
        value: 'connected_sensor',
        rationale:
          'Reports on its own. Declared from record one so that when sensors land they enter through the same door as a user reading and every downstream rule keeps working unchanged.',
        reserved: 'Declared and unused. The vision puts sensors in "later, explicitly not now".',
      },
    ],
  },
  greenhouse_ventilation: {
    name: 'greenhouse_ventilation',
    scope: 'database',
    valueType: 'string',
    postgresType: 'greenhouse_ventilation',
    ordered: true,
    summary:
      'How the greenhouse sheds heat, which decides whether a ventilation task is an instruction to the user or a note that it will happen by itself.',
    values: [
      {
        value: 'none',
        rationale:
          "No vents at all, which is a real greenhouse and the answer the space's own settings screen collects when the gardener says none are fitted. Nothing can be opened, so no venting task is raised: telling somebody to open a vent that is not there is worse than saying nothing.",
        reserved: null,
      },
      {
        value: 'manual_vents_only',
        rationale: 'Someone has to open and close them, so an excursion becomes a task.',
        reserved: null,
      },
      {
        value: 'automatic_vent_openers',
        rationale:
          'Wax-piston openers act on their own. No task is needed for a routine excursion.',
        reserved: null,
      },
      {
        value: 'powered_fan',
        rationale:
          'Forced extraction. The highest capacity, and the only option that keeps up on a still hot day.',
        reserved: null,
      },
    ],
  },
  grow_light: {
    name: 'grow_light',
    scope: 'database',
    valueType: 'string',
    postgresType: 'grow_light',
    ordered: true,
    summary:
      'What artificial light the space has, which decides whether a `yes_with_grow_light` crop is viable in it.',
    values: [
      {
        value: 'none',
        rationale: 'Daylight only, so crop viability rests entirely on the window.',
        reserved: null,
      },
      {
        value: 'supplemental',
        rationale: 'Added light extending a real daylight period.',
        reserved: null,
      },
      {
        value: 'primary',
        rationale: 'Light is the only source. A windowless room or a cupboard.',
        reserved: null,
      },
    ],
  },
  growing_medium: {
    name: 'growing_medium',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'growing_medium',
    ordered: false,
    summary:
      "What a container is filled with, which is a different question from what the container is. Shared between the crop record's `medium.media` allow-list and the `containers.growing_medium` column, so a crop cannot declare suitability for a fill a gardener cannot record. The container spec card reads it for the Fill row, and the failure it exists to prevent is a gardener filling a pot with garden soil and losing the crop to compaction.",
    values: [
      {
        value: 'garden_soil',
        rationale:
          'The native ground, worked in place. The only fill open ground has, and the one every consulted source rules out for a container: NC State chapter 16 says never to use soil from the yard in one, because it drains poorly and can carry pathogens.',
        reserved: null,
      },
      {
        value: 'raised_bed_mix',
        rationale:
          'The soil inside a raised bed, worked deeply and blended with compost or topsoil. Kept apart from `garden_soil` because Clemson HGIC 1257 prepares a bed by working the existing soil and adding a 5 to 8 cm layer of organic matter, so the fill is a blend rather than the native profile.',
        reserved: null,
      },
      {
        value: 'soilless_potting_mix',
        rationale:
          'Peat or coir with perlite, vermiculite, sand or bark, and no field soil at all. The only fill the sources allow in a pot, a bag or a tray, because a field soil in a container holds too much water and leaves the roots too little air.',
        reserved: null,
      },
    ],
  },
  growth_habit: {
    name: 'growth_habit',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'growth_habit',
    ordered: false,
    summary:
      'Whether a fruiting crop keeps extending from its growing tip or stops at a set size. It is the fact that decides whether side shoots are pinched and how much support the plant needs, and it is the reason pinching cannot be a rule about tomatoes in general. Absent on every crop the distinction does not describe, which is every crop that is not trained.',
    values: [
      {
        value: 'indeterminate',
        rationale:
          'The stem keeps extending and keeps setting fruit until frost stops it, so it needs support all season and its side shoots are pinched out to hold it to one or two stems. The cordon tomato.',
        reserved: null,
      },
      {
        value: 'determinate',
        rationale:
          'The stem stops at a set size, flowers, and ripens most of its fruit together, so pinching side shoots off it removes fruit rather than making room. Kept separate because the same crop under the same common name behaves in these two opposite ways.',
        reserved:
          'Declared for the bush tomato types in crop tier 2, which are caged rather than staked. The cherry type in this set is the indeterminate one.',
      },
    ],
  },
  harvest_method: {
    name: 'harvest_method',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'harvest_method',
    ordered: false,
    summary:
      'How the crop is taken, which decides whether `harvest` is one task or a repeating one and therefore how the task volume for the crop behaves.',
    values: [
      {
        value: 'single_cut',
        rationale: 'Cut once and the plant is finished. A whole lettuce head.',
        reserved: null,
      },
      {
        value: 'cut_and_come_again',
        rationale:
          'Cut leaves and the plant regrows for several more cuts. Generates a repeating harvest task, which is why it is not merged with `single_cut`.',
        reserved: null,
      },
      {
        value: 'successive_pick',
        rationale:
          'Individual fruits ripen over weeks and are picked as they do. Cherry tomato, bean.',
        reserved: null,
      },
      {
        value: 'lift_whole',
        rationale: 'The whole plant is pulled and the planting ends. Radish.',
        reserved: null,
      },
      {
        value: 'dig',
        rationale:
          'The crop is dug out of the soil with a tool. Distinct from `lift_whole` because it is a different job to describe to a beginner and often takes the whole bed at once.',
        reserved: 'Declared for potato in crop tier 3.',
      },
    ],
  },
  heat_relief: {
    name: 'heat_relief',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'heat_relief',
    ordered: false,
    summary:
      'What the gardener can actually do about a run of hot days, per crop. An interrupt with no action is bad news and nothing else, so a curated heat response has to name at least one of these. A closed vocabulary because each value is one written instruction in the task, and an action nothing publishes for this crop must not be offered for it.',
    values: [
      {
        value: 'shade',
        rationale:
          'Put shade over the planting through the hottest part of the day. The one action that changes the temperature the plant actually sits at, and the only one that helps a crop already carrying open flowers.',
        reserved: null,
      },
      {
        value: 'water_timing',
        rationale:
          'Water before the heat arrives rather than during it. Wet ground stays cooler than dry ground, and heat stress and water stress are reported together by every consulted source, so the two are one action.',
        reserved: null,
      },
      {
        value: 'harvest_early',
        rationale:
          'Take the crop now rather than leaving it out through the run. Only offered where there is something already worth eating, which is why it is a separate value and not folded into `shade`.',
        reserved: null,
      },
    ],
  },
  heat_stress_response: {
    name: 'heat_stress_response',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'heat_stress_response',
    ordered: false,
    summary:
      'What a run of hot days does to a crop. A closed vocabulary because each value is a different sentence the product says and a different thing the gardener does about it, so a crop that fails a new way needs a new template rather than the nearest existing one. A crop with no curated heat response carries no `heat` group at all, which is why there is no `none` value here.',
    values: [
      {
        value: 'bolt',
        rationale:
          'The plant runs to seed. It stays standing and stays green, the leaves or the root turn bitter and woody, and it never comes back. This is the value the whole group exists for, because nothing about it looks like a failure and a first-time gardener has no idea anything could have been done.',
        reserved: null,
      },
      {
        value: 'flower_drop',
        rationale:
          'Flowers form, fail to set and fall. The plant itself is unharmed and picks up again when the weather cools, so the loss is the trusses that were open during the heat rather than the crop.',
        reserved: null,
      },
      {
        value: 'poor_fruit_set',
        rationale:
          'Heat shifts the plant towards flowers that were never going to become fruit. Kept apart from `flower_drop` because nothing drops: a cucurbit opens male flower after male flower and the gardener counts flowers and waits for a courgette that is not coming.',
        reserved: null,
      },
      {
        value: 'poor_pod_set',
        rationale:
          'Heat cuts the pods a legume sets: fewer fill and the ones that do are poorer. Kept apart from `poor_fruit_set` because a pea carries one kind of flower, so nothing shifts towards flowers that were never going to fruit.',
        reserved: null,
      },
    ],
  },
  humidity_band: {
    name: 'humidity_band',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'humidity_band',
    ordered: false,
    summary:
      'The relative-humidity band a crop wants under cover, as a band rather than a percentage. A percentage is refused deliberately: no reference agrees to that resolution and nobody without a hygrometer can observe it.',
    values: [
      {
        value: 'dry',
        rationale: 'Below about 45 percent. Mediterranean herbs under glass.',
        reserved:
          'Declared for a greenhouse crop that suffers in damp air. Nothing in the v1 greenhouse set wants it.',
      },
      {
        value: 'moderate',
        rationale: 'About 45 to 70 percent. What most vegetable crops want.',
        reserved: null,
      },
      {
        value: 'humid',
        rationale: 'About 70 to 85 percent. Propagation and germination.',
        reserved:
          'Declared for the greenhouse cucumber targets. The cucumber record is curated but carries no greenhouse group, so nothing uses this value yet.',
      },
      {
        value: 'avoid_high',
        rationale:
          'Keep below about 85 percent. Phrased as a ceiling and not as a target band, because the risk it encodes is fungal disease above the line rather than a preference for any value below it.',
        reserved:
          'Declared for the greenhouse crops whose disease pressure rises with humidity, which joins the set with basil downy mildew guidance in slice 6b.',
      },
    ],
  },
  indoor_viable: {
    name: 'indoor_viable',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'indoor_viable',
    ordered: false,
    summary:
      'Whether the crop can be grown indoors, and on what terms. This enumeration also closes a real YAML footgun: unquoted `no` parses as boolean false, and a downstream truth test then reads it correctly by accident. Typed as a closed string vocabulary, the parse fails loudly instead.',
    values: [
      {
        value: 'no',
        rationale:
          'Will not produce anything worth having indoors. Quoted in YAML, and rejected as a boolean by the schema.',
        reserved: null,
      },
      {
        value: 'yes',
        rationale: 'Produces indoors on a bright windowsill with no added light.',
        reserved:
          'Declared for chives and microgreens in crop tier 1, which produce on a windowsill with no added light.',
      },
      {
        value: 'yes_with_grow_light',
        rationale:
          'Produces indoors only with supplementary light. Distinct from `yes` because the engine must generate a `light.adjust` path for it and must warn at space creation when the space has no grow light.',
        reserved: null,
      },
    ],
  },
  late_sowing_habit: {
    name: 'late_sowing_habit',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'late_sowing_habit',
    ordered: false,
    summary:
      "Whether the crop has a second sowing late in the year, after its curated spring band has shut, and how that sowing is dated. The curated band opens on an offset every extension service publishes and closes on a bound ten of the thirteen conflict notes on that field call the curator's own, so a gardener who set a garden up in August was offered nothing at all. The engine answered that by deriving a late window for every crop alike. This field is where the answer belongs instead, because when a crop may be sown is agronomic advice and a beginner given the wrong one loses their first crop.",
    values: [
      {
        value: 'counted_back_from_frost',
        rationale:
          'There is a late sowing, and it is dated by counting the record\'s own `sowing.days_to_maturity` back from the first autumn frost the crop\'s frost tolerance selects. That is the rule the consulted fall gardening publications state and it is the whole of it: Iowa State says "Once you have the total time needed to produce a crop, work backward from the average first frost to find the sowing date", and adds that a tender crop needs longer because it will not stand a light frost, which is the percentile the frost band is already read at. Both figures are curated already, so the record states that the rule applies here rather than restating a number it can read.',
        reserved: null,
      },
      {
        value: 'overwinters_from_autumn_sowing',
        rationale:
          'There is a late sowing, it goes in in autumn, and what it is sown for is the following spring. Iowa State names the cool season annuals a fall planting takes and says what is planted in fall "can be left in the ground through the winter months"; Clemson marks the annuals that "can be sown as seed in the fall"; Georgia lists Annuals to Sow in Fall. Not one of the three dates that sowing off days to maturity, because maturity is not what it is racing. What has to happen before the winter is emergence, so the window closes on the last day the seed can still come up before the first autumn frost, which is the record\'s own `sowing.germination_days` counted back from it. The days to maturity are not read at all, which is the whole difference from the value above.',
        reserved: null,
      },
      {
        value: 'none',
        rationale:
          "There is no late sowing. Either the crop is never sown outdoors at all, so a late outdoor window would be about a sowing that never happens, or the publications that name which crops a fall garden takes considered this crop's category and left it out. The product then says nothing once the curated band shuts, which is the silent direction and the safe one.",
        reserved: null,
      },
      {
        value: 'not_curated',
        rationale:
          "Nobody has read a source about a late sowing for this crop yet, and the engine's own derivation still answers for it. Every fall gardening publication consulted names vegetables only, so for an ornamental annual absence from one carries no information either way, and saying `none` on that basis would be inventing a refusal. This value is what makes the fallback visible rather than silent: a record carrying it is a curation job outstanding, and the derivation goes the day the last one is answered.",
        reserved: null,
      },
    ],
  },
  leaf_tone: {
    name: 'leaf_tone',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'leaf_tone',
    ordered: true,
    summary:
      "Which step of the design system's four-step leaf ramp a crop's foliage sits on. The garden draws nine silhouettes rather than one drawing per crop, so colour is the only thing that tells two crops on the same silhouette apart, and this is the half of it that answers for the leaves. The values are the earth palette's own leaf tokens and nothing else: a crop chooses a step of a ramp the design system already publishes, and never a colour of its own. The order is declared, from the lightest tone to the darkest, and the drawing reads it as an order rather than as a set of names. Like `plant_archetype` it is uncited, because no extension source publishes how green a plant is.",
    values: [
      {
        value: 'leaf1',
        rationale:
          'The lightest step. Bright, slightly yellow young foliage that reads as new growth even at full size. Radish tops, cress, salad leaves.',
        reserved: null,
      },
      {
        value: 'leaf2',
        rationale:
          "A bright mid-green, and the step the design system's own glyph sheet is drawn around, so a crop that names it is drawn exactly as the plant glyph card draws it. Basil, cucumber, lettuce.",
        reserved: null,
      },
      {
        value: 'leaf3',
        rationale:
          'A deeper mid-green. The step for foliage a gardener would call dark without calling it black-green. Tomato, courgette, chard.',
        reserved: null,
      },
      {
        value: 'leaf4',
        rationale:
          'The darkest step. Heavy, deep green foliage on a large-leaved plant. Winter squash, kale, mature brassica.',
        reserved: null,
      },
    ],
  },
  lifecycle: {
    name: 'lifecycle',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'lifecycle',
    ordered: false,
    summary:
      'How long the plant lives and therefore what shape its calendar has. This is the field that decides whether a record needs the `perennial` group.',
    values: [
      {
        value: 'annual',
        rationale:
          'Sown, grown, harvested and finished inside one season. The whole v1 crop set except chives.',
        reserved: null,
      },
      {
        value: 'biennial',
        rationale:
          'Vegetative in year one, flowers and sets seed in year two. Distinct from `annual` because the harvest and the bolt happen in different years.',
        reserved: null,
      },
      {
        value: 'tender_perennial',
        rationale:
          'Perennial where it is warm enough, grown as an annual where it is not. Distinct from `herbaceous_perennial` because the engine must still run the annual calendar for it in a cold zone.',
        reserved: 'Declared for chilli and rosemary in crop tiers 2 and 3.',
      },
      {
        value: 'herbaceous_perennial',
        rationale:
          'Dies back to the ground each winter and regrows from the crown. Needs the `perennial` group and the recurring stage spine.',
        reserved: 'Chives carries this value once it is curated.',
      },
      {
        value: 'woody_perennial',
        rationale:
          "Keeps permanent above-ground structure through winter, so pruning depends on last year's growth. Differs from `herbaceous_perennial` in exactly that way, which is why they are not one value.",
        reserved: 'Declared for the soft-fruit and tree-fruit work. Nothing in v1 uses it.',
      },
      {
        value: 'bulb',
        rationale:
          'Stores its whole next season underground and is planted as a bulb rather than sown. Differs from `herbaceous_perennial` because propagation and dormancy are both driven by the storage organ.',
        reserved: 'Declared for garlic and bulb onion in crop tier 3.',
      },
    ],
  },
  location_source: {
    name: 'location_source',
    scope: 'database',
    valueType: 'string',
    postgresType: 'location_source',
    ordered: false,
    summary:
      'Where the coordinates came from. Recorded because location must be a first-class editable field rather than implicitly the device, which is both a documented category-wide complaint and the thing that makes testing a North American garden from another continent work.',
    values: [
      { value: 'gps', rationale: 'A device fix the user confirmed.', reserved: null },
      {
        value: 'manual',
        rationale: 'The user typed a place. A first-class path, never a fallback.',
        reserved: null,
      },
    ],
  },
  notification_channel: {
    name: 'notification_channel',
    scope: 'database',
    valueType: 'string',
    postgresType: 'notification_channel',
    ordered: false,
    summary:
      'Which channel a notification was sent on. Three, and no fourth: two importance levels for the daily digest and one for the frost interrupt. A single digest that fires loudly on a day with nothing to do is muted within a fortnight, and muting it takes the interrupt down with it, so which level is used is decided by whether there is work rather than by how much attention the product wants. Closed because the phone creates one Android channel per value at first launch and the sender names one on every push, so a fourth has to break the compile at both ends.',
    values: [
      {
        value: 'digest.quiet',
        rationale:
          'The daily digest on a day with no work. Posts to the shade with no sound, no vibration and no badge. It is there if you look, and it is what tells a beginner the system is still watching rather than broken.',
        reserved: null,
      },
      {
        value: 'digest.active',
        rationale: 'The daily digest on a day with work. Sound, and one thing named.',
        reserved: null,
      },
      {
        value: 'frost.interrupt',
        rationale:
          'The forecast crossed the frost threshold and a task about it is still open. Its own channel so it can be kept while the digest is muted, and the only class allowed to break through. It is not scheduled at all: it fires on a change in the weather, which is why it can be trusted to mean something.',
        reserved: null,
      },
    ],
  },
  notification_kind: {
    name: 'notification_kind',
    scope: 'database',
    valueType: 'string',
    postgresType: 'notification_kind',
    ordered: true,
    summary:
      'A kind of message the product sends, as a gardener would name it, and the unit the gardener turns on and off. It is one level above `notification_channel`, which is how a message is posted rather than what it is about: the daily message is one kind on two channels, because a quiet day and a busy one are the same message posted at two importance levels. Ordered, because the order declared here is the order the rows are drawn in on the notification settings view. Closed because every kind has to declare its own label and its own default before it can be sent, so a fourth has to break the compile at both ends rather than arriving as a row nobody can answer.',
    values: [
      {
        value: 'daily_message',
        rationale:
          "The message that says what the garden wants today, sent once a day at the hour the gardener chose. It covers both digest channels, because the quiet day and the busy day are one message and a gardener who wanted one without the other would be asking for the product to go silent on the days it has nothing to say, which is the digest's own reason for existing.",
        reserved: null,
      },
      {
        value: 'frost_warning',
        rationale:
          'The one message allowed to break through, sent on the night a frost is forecast over a bed with something in it that the cold reaches. Its own kind rather than part of the daily message, because it is the one thing this product sends that cannot wait until the morning, and because the gardener has to be able to keep it while the daily message is off.',
        reserved: null,
      },
    ],
  },
  pinch_style: {
    name: 'pinch_style',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'pinch_style',
    ordered: false,
    summary:
      'What is taken off when a crop is pinched. The `pinch` stage action says the job happens and this says which job it is, because the two kinds are opposite instructions: one removes a shoot the gardener must learn to recognise and leaves the tip alone, and the other removes the tip itself. A record carrying neither is a crop that is never pinched, which is most of them.',
    values: [
      {
        value: 'side_shoot',
        rationale:
          'Remove the shoot that forms in the V where a leaf meets the main stem, and leave the growing tip. The tomato job. A beginner does not know the shoot exists, and left alone each one becomes a stem of its own.',
        reserved: null,
      },
      {
        value: 'growing_tip',
        rationale:
          'Remove the tip of the stem itself, back to a pair of leaves, so the plant branches instead of running up. The basil job, and the exact opposite of `side_shoot`, which is why one value could not cover both.',
        reserved: null,
      },
    ],
  },
  plant_archetype: {
    name: 'plant_archetype',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'plant_archetype',
    ordered: false,
    summary:
      'Which drawn silhouette stands for this crop in the garden plot. The design system draws eleven shapes at four growth stages rather than one drawing per crop, so a crop names the shape it is drawn as and the fortieth crop costs no drawing at all. It is a fact about how the plant looks from above, which is why it sits beside `crop_family` on the record rather than inside a cited field group: no extension source publishes a silhouette.',
    values: [
      {
        value: 'rosette',
        rationale:
          'A low whorl of leaves opening from a central point, widening as it grows. Lettuce, spinach, chard, rocket.',
        reserved: null,
      },
      {
        value: 'root',
        rationale:
          'A tuft of top growth over a swollen root, and the root is drawn once it is the part worth lifting. Radish, carrot, beetroot, turnip.',
        reserved: null,
      },
      {
        value: 'tuber',
        rationale:
          'A low haulm sitting close over a cluster of swellings strung on a stolon, so the drawing counts them rather than showing one. Potato, sweet potato, Jerusalem artichoke.',
        reserved:
          'Declared with the silhouette. Nothing in this set is a tuber, and the first one is a potato.',
      },
      {
        value: 'fruiting',
        rationale:
          'A single upright stem carrying leaves in tiers and fruit hanging off it. Tomato, pepper, aubergine.',
        reserved: null,
      },
      {
        value: 'vine',
        rationale:
          'A sprawling runner with large leaves spreading away from one crown, which is why it is drawn wider than its container. Bean, cucumber, courgette, watermelon.',
        reserved: null,
      },
      {
        value: 'herb',
        rationale:
          'A short bushy plant of paired leaves on branching stems, picked continuously rather than lifted. Basil, mint, coriander, parsley.',
        reserved: null,
      },
      {
        value: 'allium',
        rationale:
          'Upright strap leaves rising from a bulb at ground level. Spring onion, chive, garlic.',
        reserved: null,
      },
      {
        value: 'brassica',
        rationale:
          'Broad leaves on a thick stem with a head forming at the centre once it matures. Kale, broccoli, cabbage.',
        reserved: null,
      },
      {
        value: 'flower',
        rationale:
          'A slim stem with small leaves and an open bloom at the top, which is the part the gardener is growing it for. Marigold, nasturtium, calendula.',
        reserved: null,
      },
      {
        value: 'tree',
        rationale:
          'A bare woody trunk under a canopy that holds the crop clear of the ground, drawn the same whether the crop is a fruit or a nut. Apple, plum, cherry, walnut, hazel.',
        reserved:
          'Declared with the silhouette. Nothing in this set is a tree, and the first one is an apple.',
      },
      {
        value: 'micro',
        rationale:
          'Many seedlings sown shoulder to shoulder and cut as one, so the drawing is a stand rather than a plant. Microgreens, cress, salad mix.',
        reserved:
          'Declared for the microgreen pass, which is the only crop kind a windowsill tray suits.',
      },
    ],
  },
  planting_source: {
    name: 'planting_source',
    scope: 'database',
    valueType: 'string',
    postgresType: 'planting_source',
    ordered: false,
    summary:
      'Whether the user started from seed or bought a plant, which decides where on the stage spine the planting begins.',
    values: [
      {
        value: 'seed',
        rationale: 'Starts at `sown` and runs the germination path.',
        reserved: null,
      },
      {
        value: 'seedling',
        rationale: 'Starts at `seedling` and skips sowing and germination entirely.',
        reserved: null,
      },
    ],
  },
  planting_status: {
    name: 'planting_status',
    scope: 'database',
    valueType: 'string',
    postgresType: 'planting_status',
    ordered: false,
    summary:
      'What state a planting is in. The last two values exist for the perennial work and are unused in v1.',
    values: [
      {
        value: 'planned',
        rationale:
          'The user has chosen the crop and the space but nothing is in the ground yet. This is the state a `sow.direct` or `sow.indoor` task is generated for, and without it a planting would have to claim it was already sown before anything told the user to sow it.',
        reserved: null,
      },
      { value: 'active', rationale: 'Growing. Generates tasks.', reserved: null },
      {
        value: 'harvested',
        rationale: 'Finished and taken. Terminal for an annual.',
        reserved: null,
      },
      {
        value: 'failed',
        rationale: 'Died or never produced. Terminal, and the diary must carry why.',
        reserved: null,
      },
      {
        value: 'removed',
        rationale:
          'Pulled out deliberately. Distinct from `failed` because one is an outcome and the other is a decision.',
        reserved: null,
      },
      {
        value: 'overwintering',
        rationale:
          'Alive through winter and expected to resume. Generates protection tasks and no growth tasks.',
        reserved: 'Declared for garlic in crop tier 3 and the post-v1 perennial pass.',
      },
      {
        value: 'dormant',
        rationale:
          'Alive, above-ground growth gone, generating nothing at all. Distinct from `overwintering` because that one still needs looking after and this one does not.',
        reserved: 'Declared for the post-v1 perennial pass.',
      },
    ],
  },
  problem_kind: {
    name: 'problem_kind',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'problem_kind',
    ordered: false,
    summary: 'What kind of thing is going wrong, which decides the shape of the response.',
    values: [
      {
        value: 'pest',
        rationale: 'A living animal is eating or damaging the plant.',
        reserved: null,
      },
      {
        value: 'disease',
        rationale: 'A pathogen, meaning a fungus, bacterium, virus or oomycete.',
        reserved: null,
      },
      {
        value: 'disorder',
        rationale:
          'Neither: a physiological problem caused by conditions, such as blossom end rot or bolting. Kept separate because the response is to change what the gardener is doing rather than to treat anything.',
        reserved: null,
      },
    ],
  },
  problem_severity: {
    name: 'problem_severity',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'problem_severity',
    ordered: true,
    summary:
      'How much a problem costs if it is left alone, which is how the correction queue triages.',
    values: [
      {
        value: 'low',
        rationale: 'Cosmetic or a small yield loss. The plant survives and produces.',
        reserved: null,
      },
      {
        value: 'moderate',
        rationale: 'Significant yield loss, or the plant survives in poor shape.',
        reserved: null,
      },
      {
        value: 'high',
        rationale: 'The planting is lost, or the crop is unsafe or inedible.',
        reserved: null,
      },
    ],
  },
  propagation_method: {
    name: 'propagation_method',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'propagation_method',
    ordered: false,
    summary:
      'How a planting is started. An array field on the crop record: a crop may legitimately support several. Six values exist for the perennial, soft-fruit and tree-fruit work and are unused in v1.',
    values: [
      {
        value: 'direct_sow',
        rationale:
          'Seed goes straight into its final position rather than into a tray to be moved on later. A final position is a bed, a pot, a plastic container or a grow bag the crop is grown to harvest in, and it counts whether that stands under the open sky or under glass: sowing radish straight into a greenhouse bed is ordinary practice. A windowsill tray is not one, because nothing roots in it, and neither is anything inside a dwelling.',
        reserved: null,
      },
      {
        value: 'sow_indoor_transplant',
        rationale:
          'Seed starts under cover and the plant is moved out later. Implies hardening off.',
        reserved: null,
      },
      {
        value: 'seedling_purchase',
        rationale:
          'The user buys a young plant. Distinct from `sow_indoor_transplant` because the stage spine starts partway through and no germination task is generated.',
        reserved:
          'Declared for the user who buys a plant rather than sowing it, which the app supports from slice 10 onward.',
      },
      {
        value: 'division',
        rationale: 'An established clump is split. Chives, rhubarb.',
        reserved: 'Declared for chives in crop tier 1 and the perennial pass.',
      },
      {
        value: 'cutting',
        rationale: 'A severed shoot is rooted. Mint, soft fruit.',
        reserved: 'Declared for the post-v1 perennial pass.',
      },
      {
        value: 'tuber',
        rationale: 'A storage stem is planted. Potato.',
        reserved: 'Declared for potato in crop tier 3.',
      },
      {
        value: 'set',
        rationale: 'A part-grown bulb is planted rather than sown. Onion sets.',
        reserved: 'Declared for bulb onion in crop tier 3.',
      },
      {
        value: 'bulb',
        rationale: 'A true bulb or clove is planted. Garlic.',
        reserved: 'Declared for garlic in crop tier 3.',
      },
      {
        value: 'crown',
        rationale: 'A dormant root crown is planted. Rhubarb, asparagus.',
        reserved: 'Declared for the post-v1 perennial pass.',
      },
      {
        value: 'bare_root',
        rationale: 'A dormant woody plant is planted with no soil. Cane fruit, trees.',
        reserved: 'Declared for the post-v1 fruit pass.',
      },
      {
        value: 'runner',
        rationale: 'A rooted daughter plant on a stolon. Strawberry.',
        reserved: 'Declared for strawberry in crop tier 3.',
      },
      {
        value: 'grafted',
        rationale:
          'A named variety on a chosen rootstock, which is what actually sets the final size of a fruit tree. Kept separate from `bare_root` because the rootstock, not the variety, drives spacing and yield.',
        reserved: 'Declared for the post-v1 tree-fruit pass.',
      },
    ],
  },
  readiness_mark: {
    name: 'readiness_mark',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'readiness_mark',
    ordered: false,
    summary:
      'What the gardener has said about already owning one kind of supply. The have-or-need mark the design system puts on the container spec card, in the vocabulary the engine reads: a specification nobody has confirmed is a document, and the mark is what turns it into a job. Three states, because unknown is not the same as fine. Stored a row at a time in `planting_supply_marks`, keyed on the plant and the supply together.',
    values: [
      {
        value: 'have_it',
        rationale:
          'The gardener says they already own it. Nothing further is scheduled about that supply, so no acquisition task is ever raised for it.',
        reserved: null,
      },
      {
        value: 'need_it',
        rationale:
          'The gardener says they do not own it. It counts as outstanding and an acquisition task is raised for it against the date it is needed.',
        reserved: null,
      },
      {
        value: 'not_said',
        rationale:
          'The product has not been told. The default for every new planting, and it counts as outstanding rather than as fine, because assuming otherwise would be the agent inventing user context.',
        reserved: null,
      },
    ],
  },
  region_scope: {
    name: 'region_scope',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'region_scope',
    ordered: false,
    summary:
      'What a regional override is keyed on. Every override list is empty at launch and the shape exists so adding one later touches no record.',
    values: [
      {
        value: 'country',
        rationale:
          "An ISO country code. The coarsest scope and the one a national authority's advice maps onto.",
        reserved: 'Declared and unused. Every override list is empty at launch.',
      },
      {
        value: 'admin1',
        rationale: 'A state or province. Where a national figure is wrong for one region.',
        reserved: 'Declared and unused. Every override list is empty at launch.',
      },
      {
        value: 'hardiness_zone',
        rationale:
          'A USDA or NRCan zone. Where the difference tracks winter cold rather than administrative boundaries.',
        reserved: 'Declared and unused. Every override list is empty at launch.',
      },
      {
        value: 'climate_cell',
        rationale:
          'A single derived climate cell. The finest scope, reserved for a genuinely local correction such as a coastal strip that behaves unlike its zone.',
        reserved: 'Declared and unused. Every override list is empty at launch.',
      },
    ],
  },
  sensor_quantity: {
    name: 'sensor_quantity',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'sensor_quantity',
    ordered: false,
    summary:
      "What a sensor measures. Each value names its unit, so a stored number never needs a second column to say what it is: metric on disk, converted for the gardener's chosen unit system only when it is shown.",
    values: [
      {
        value: 'rain_mm',
        rationale:
          "Rain that fell, in millimetres. A day's value is whole days only, folded from the running total.",
        reserved: null,
      },
      {
        value: 'air_temp_min_c',
        rationale: 'The lowest air temperature of a day, in degrees Celsius.',
        reserved: 'Declared and unused. A later phase reads measured lows for frost.',
      },
      {
        value: 'air_temp_max_c',
        rationale: 'The highest air temperature of a day, in degrees Celsius.',
        reserved: 'Declared and unused. A later phase reads measured highs for heat.',
      },
      {
        value: 'soil_moisture_pct',
        rationale: 'How wet the soil is, as a percentage of what the sensor can read.',
        reserved: 'Declared and unused. A later phase holds watering when the soil is moist.',
      },
      {
        value: 'soil_temp_c',
        rationale: 'Soil temperature, in degrees Celsius.',
        reserved: 'Declared and unused. A later phase reads it for sowing.',
      },
      {
        value: 'relative_humidity',
        rationale: 'Relative humidity of the air, as a percentage.',
        reserved: 'Declared and unused. A later phase reads it for greenhouse venting.',
      },
    ],
  },
  sensor_source: {
    name: 'sensor_source',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'sensor_source',
    ordered: false,
    summary:
      "Which brand or route a sensor's numbers come from. It decides how the engine gets the readings: Ecowitt and Ambient Weather are pulled with the gardener's own keys, and a web push is sent by the gardener's own hub.",
    values: [
      {
        value: 'ecowitt',
        rationale:
          "An Ecowitt station read from the Ecowitt cloud with the gardener's own two keys.",
        reserved: null,
      },
      {
        value: 'ambient_weather',
        rationale:
          "An Ambient Weather station read from its cloud with the gardener's keys and a Trellis application key.",
        reserved:
          'Declared and unused. A later source, and it needs a Trellis developer key first.',
      },
      {
        value: 'web_push',
        rationale:
          'A sensor that sends its own readings over HTTPS, for example through Home Assistant.',
        reserved: 'Declared and unused. A later source, with a per-sensor push key.',
      },
    ],
  },
  shade_level: {
    name: 'shade_level',
    scope: 'database',
    valueType: 'string',
    postgresType: 'shade_level',
    ordered: true,
    summary:
      'How much the space is shaded by things the sun-hours estimate does not already capture, such as a wall, a fence or a tree. The vision asks for it explicitly as user-supplied context.',
    values: [
      { value: 'none', rationale: 'Nothing blocks the sun through the day.', reserved: null },
      {
        value: 'light',
        rationale: 'Dappled or brief shade. Does not change crop suitability.',
        reserved: null,
      },
      {
        value: 'partial',
        rationale: 'A meaningful part of the day is shaded, which narrows what is worth growing.',
        reserved: null,
      },
      {
        value: 'heavy',
        rationale:
          'Shaded most of the day. Only the shade-tolerant end of the crop set applies. The under-a-roof answer, so rain does not reach it.',
        reserved: null,
      },
    ],
  },
  source_tier: {
    name: 'source_tier',
    scope: 'crop',
    valueType: 'integer',
    postgresType: null,
    ordered: true,
    summary:
      'How authoritative a reference is. Lower is stronger. The reconciliation rule resolves a conflict by tier before anything else.',
    values: [
      {
        value: 1,
        rationale:
          'A national or state agricultural authority. US extension services, USDA, Agriculture and Agri-Food Canada, provincial ministries. Every field group needs at least one.',
        reserved: null,
      },
      {
        value: 2,
        rationale:
          "A seed house publishing figures for a named cultivar. Johnny's, High Mowing, West Coast Seeds, Veseys.",
        reserved:
          'Declared and unused. The first three records are curated from extension services only, and seed houses join as records 4 to 40 land.',
      },
      {
        value: 3,
        rationale:
          "General horticultural literature, used as a sanity check only. RHS, the Old Farmer's Almanac. Never sufficient on its own and never wins a conflict.",
        reserved:
          'Declared and unused, and deliberately so. General horticultural literature is a sanity check and never the reason a number is in a record.',
      },
    ],
  },
  space_placement: {
    name: 'space_placement',
    scope: 'database',
    valueType: 'string',
    postgresType: 'space_placement',
    ordered: false,
    summary:
      'Where the space physically sits. The vision names these directly: balcony, backyard, front yard, greenhouse or indoors, and indoors means a windowsill, a room or a rooftop.',
    values: [
      {
        value: 'balcony',
        rationale: 'Outdoor, container-only, often single-aspect and windy.',
        reserved: null,
      },
      {
        value: 'backyard',
        rationale: 'Outdoor ground or beds behind the dwelling.',
        reserved: null,
      },
      {
        value: 'front_yard',
        rationale:
          'Outdoor ground or beds in front. Kept separate from `backyard` because aspect and the willingness to put a grow bag there differ.',
        reserved: null,
      },
      {
        value: 'rooftop',
        rationale: 'Outdoor, container-only, exposed to wind on every side.',
        reserved: null,
      },
      {
        value: 'patio',
        rationale: 'Outdoor hard standing. Containers, usually against a wall that holds heat.',
        reserved: null,
      },
      {
        value: 'windowsill',
        rationale: 'Indoor, light from one direction, shallow containers only.',
        reserved: null,
      },
      {
        value: 'room',
        rationale: 'Indoor, away from a window, which implies a grow light.',
        reserved: null,
      },
      {
        value: 'greenhouse_interior',
        rationale: 'Inside a greenhouse structure. Only valid where `exposure` is `greenhouse`.',
        reserved: null,
      },
    ],
  },
  space_purpose: {
    name: 'space_purpose',
    scope: 'database',
    valueType: 'string',
    postgresType: 'space_purpose',
    ordered: false,
    summary:
      'What the gardener says a space is for. Setting up asks it as food, flowers or both, and records an indoor space as food without asking, because no flower in the catalogue grows indoors. The crop shortlist narrows and orders by it alongside `crop_category`. A space with no stated purpose, which is every space written before the question existed, is read as `trying_it`, which excludes no category. Nothing else could derive it: a south-facing bed suits food and flowers equally well, and the place says nothing about which one this person wants.',
    values: [
      {
        value: 'food',
        rationale:
          'Something to eat. The shortlist leans on the edible categories, which are the four vegetable and legume values plus `herb`.',
        reserved: null,
      },
      {
        value: 'flowers',
        rationale:
          'Flowers to look at. Deliberately not named `ornamental`, because `crop_category.ornamental` is a narrower botanical statement that excludes `flowering_annual`, and one word meaning two things across two scopes is how a vocabulary drifts.',
        reserved: null,
      },
      {
        value: 'both',
        rationale:
          'Food and flowers together, which is a real answer and not an absence of one. A bed with both is the case the design system draws for a south aspect, so it is a value rather than a null.',
        reserved: null,
      },
      {
        value: 'trying_it',
        rationale:
          'The gardener is finding out whether they like gardening. It is not `both` and it is not a skip: it says the shortlist should favour what succeeds quickly over what the space could carry.',
        reserved: null,
      },
    ],
  },
  stage_action: {
    name: 'stage_action',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'stage_action',
    ordered: false,
    summary:
      'What the gardener does during a stage. An array field. This is the vocabulary the generator maps onto task families, so a value with no family is a crop that carries an instruction nothing will ever say.',
    values: [
      {
        value: 'water',
        rationale: 'Apply water. Every stage of every crop except dormancy.',
        reserved: null,
      },
      {
        value: 'feed',
        rationale:
          'Apply nutrients, which is a separate act from watering even when they happen together.',
        reserved:
          'Declared for the fruiting crops that need a feeding rule, which is one of the four families deferred out of the MVP.',
      },
      {
        value: 'thin',
        rationale:
          'Remove surplus seedlings so the rest have room. Radish and lettuce need it and a beginner will not know to.',
        reserved: null,
      },
      {
        value: 'pot_on',
        rationale: 'Move to a larger container while still under cover.',
        reserved: null,
      },
      {
        value: 'harden_off',
        rationale: 'Acclimatise an indoor-raised plant to outdoor conditions over several days.',
        reserved: null,
      },
      {
        value: 'transplant',
        rationale: 'Move to the final position.',
        reserved:
          'Declared for the stage that plants out. The v1 records express planting out as a `transplant` task rather than a stage action, and both spellings are kept because a perennial divides without a task.',
      },
      { value: 'support', rationale: 'Stake, cane or tie in.', reserved: null },
      {
        value: 'prune',
        rationale: 'Cut away growth to shape or renew the plant.',
        reserved:
          'Declared for the woody perennials in crop tier 3. Pinching a tomato is `pinch`, not `prune`.',
      },
      {
        value: 'pinch',
        rationale:
          'Remove a growing tip or side shoot with finger and thumb. Kept separate from `prune` because on a tomato it is a weekly job on soft growth and `prune` reads as something requiring tools and nerve.',
        reserved: null,
      },
      {
        value: 'pollinate',
        rationale:
          'Say what has to reach the flowers for fruit to form. Only ever carried by a crop whose record lists male and female flowers, because on a crop with perfect flowers there is nothing to say and saying it anyway would invent a worry.',
        reserved: null,
      },
      {
        value: 'harvest',
        rationale: 'Pick or lift the crop, whether once or repeatedly.',
        reserved: null,
      },
      {
        value: 'protect',
        rationale: 'Cover, fleece or move under cover against frost.',
        reserved: null,
      },
      {
        value: 'vent',
        rationale: 'Open or close a greenhouse. Only reachable in a greenhouse space.',
        reserved: 'Declared for the greenhouse venting family, which lands in slice 6b.',
      },
      {
        value: 'observe',
        rationale: 'Look at the plant and answer a question. The confirmation loop.',
        reserved: 'Declared for the confirmation loop, which lands in slice 11.',
      },
      {
        value: 'mulch',
        rationale: 'Cover the soil surface.',
        reserved: 'Declared for crop tiers 2 and 3.',
      },
      {
        value: 'divide',
        rationale:
          'Split an established clump, which is both propagation and maintenance for a perennial.',
        reserved: 'Declared for chives and the post-v1 perennial pass.',
      },
    ],
  },
  stage_entry_condition_kind: {
    name: 'stage_entry_condition_kind',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'stage_entry_condition_kind',
    ordered: false,
    summary: 'What causes a planting to move into a stage. Each kind carries its own extra fields.',
    values: [
      {
        value: 'task_completed',
        rationale:
          'The user completed a task of a named family. Sowing moves a planting into `sown`.',
        reserved: null,
      },
      {
        value: 'user_observation',
        rationale:
          'The user answered a confirmation question. Carries the prompt text. This is the mechanism that catches a wrong germination figure in a real garden.',
        reserved: null,
      },
      {
        value: 'elapsed_days',
        rationale:
          'Time since the previous stage. The weakest condition and the fallback when nothing observable marks the change.',
        reserved: null,
      },
      {
        value: 'date_relative_to_frost',
        rationale:
          'A date offset from the local last or first frost. The frost-anchored encoding applied to a stage.',
        reserved:
          'Declared for the autumn-sown crops in crop tier 2, whose stages turn on the first frost rather than on the last.',
      },
      {
        value: 'soil_temp_reached',
        rationale:
          'Soil temperature crossed a threshold. What gates a warm-soil crop such as bush bean.',
        reserved:
          'Declared for the crops whose stage advance is a soil temperature rather than a date. The v1 records use soil temperature as a sowing gate instead.',
      },
      {
        value: 'photoperiod_reached',
        rationale:
          'Daylength crossed a threshold, which is the only condition a daylength-sensitive crop responds to.',
        reserved: 'Declared for bulb onion in crop tier 3.',
      },
    ],
  },
  stage_key: {
    name: 'stage_key',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'stage_key',
    ordered: true,
    summary:
      'The growth stage spine. Ordered, because the engine advances a planting along it and the linter checks that stage durations sum consistently with `days_to_maturity`. The last three values exist for the recurring perennial cycle.',
    values: [
      {
        value: 'sown',
        rationale: 'Seed is in the ground or the tray and nothing is visible yet.',
        reserved: null,
      },
      {
        value: 'germinated',
        rationale:
          'First shoots visible. The first stage a user can confirm by eye, which is what makes it a separate stage from `sown`.',
        reserved: null,
      },
      {
        value: 'seedling',
        rationale:
          'True leaves present, plant still fragile and frost-sensitive at its most tender.',
        reserved: null,
      },
      {
        value: 'vegetative',
        rationale:
          'Growing leaf and stem, established. For a leaf or root crop this is also the run-up to harvest.',
        reserved: null,
      },
      {
        value: 'flowering',
        rationale:
          'Flowers open. Separate from `fruiting` because pollination advice and water demand differ between them.',
        reserved: null,
      },
      {
        value: 'fruiting',
        rationale: 'Fruit setting and swelling. Peak water demand for a tomato.',
        reserved: null,
      },
      {
        value: 'harvest',
        rationale:
          'Ready to pick or lift. Its duration is the harvest window rather than a growth period.',
        reserved: null,
      },
      {
        value: 'senescence',
        rationale:
          'Declining and past useful production. What triggers the `end_of_life` task family.',
        reserved:
          'Declared for the end-of-life family. The v1 records stop at harvest, and the stage joins when `end_of_life` is generated.',
      },
      {
        value: 'establishment',
        rationale:
          "A perennial's first-year phase, before it produces anything. Distinct from `vegetative` because it recurs never and carries tasks (staking, watering in) that later years do not.",
        reserved: 'Declared for the post-v1 perennial pass.',
      },
      {
        value: 'dormant',
        rationale: 'Above-ground growth has stopped for winter and the plant is alive but idle.',
        reserved: 'Declared for the post-v1 perennial pass.',
      },
      {
        value: 'bud_break',
        rationale:
          "Spring resumption of growth. It is a stage rather than an event because a perennial's whole recurring calendar is anchored to it, the way an annual's is anchored to last frost.",
        reserved: 'Declared for the post-v1 perennial pass.',
      },
    ],
  },
  status_actor: {
    name: 'status_actor',
    scope: 'database',
    valueType: 'string',
    postgresType: 'status_actor',
    ordered: false,
    summary:
      'Who caused a status change. A closed vocabulary because an unknown actor is a bug rather than a new kind of actor. This is what makes the difference between a fact and an assumption legible in the diary.',
    values: [
      {
        value: 'user',
        rationale:
          'The gardener acted in the app. The only actor whose events carry an `actor_profile_id`, enforced by a check constraint.',
        reserved: null,
      },
      {
        value: 'engine',
        rationale:
          'The deterministic pipeline acted. Revalidation, expiry, rain auto-satisfy. Every engine expiry is an assumption, not a fact.',
        reserved: null,
      },
      {
        value: 'agent',
        rationale:
          'A model verdict caused it. Veto only, and a check constraint forbids this actor from ever completing a task.',
        reserved: null,
      },
      {
        value: 'curator',
        rationale:
          'A crop-record correction invalidated the task. Kept separate from `engine` so the blast radius of a bad record can be measured after the fact.',
        reserved: null,
      },
      {
        value: 'system',
        rationale: 'Migration, backfill or account purge. Never appears in normal operation.',
        reserved: null,
      },
    ],
  },
  status_reason: {
    name: 'status_reason',
    scope: 'database',
    valueType: 'string',
    postgresType: 'status_reason',
    ordered: false,
    summary:
      'Why a status changed. Enumerated rather than free text because the cancel rate is a tracked metric with a threshold, and a string reason cannot be counted. The human sentence lives beside it in `reason_detail`, which nothing branches on.',
    values: [
      { value: 'user_completed', rationale: 'The user said they did it.', reserved: null },
      {
        value: 'user_declined',
        rationale:
          'The user said they did not do it and will not. A fact, unlike an unanswered expiry.',
        reserved: null,
      },
      {
        value: 'rain_satisfied',
        rationale:
          'Rain fell, so a watering task no longer needed doing. Auto-satisfaction rather than cancellation of a mistake.',
        reserved: null,
      },
      {
        value: 'hard_freeze_in_window',
        rationale:
          'A hard freeze entered the trustworthy forecast band and closed a sowing or transplanting window.',
        reserved: null,
      },
      {
        value: 'frost_risk_cleared',
        rationale: 'The frost that justified a protection task is no longer forecast.',
        reserved: null,
      },
      {
        value: 'precondition_false',
        rationale:
          "The task's own recorded precondition failed on revalidation. The generic case of which the two above are named instances.",
        reserved: null,
      },
      {
        value: 'window_elapsed_no_response',
        rationale:
          'The window closed with no answer. The one reason that marks an assumption rather than a fact, which is why it is never written with `actor = user`.',
        reserved: null,
      },
      {
        value: 'superseded_by_new_task',
        rationale: 'A later task covers the same work.',
        reserved: null,
      },
      {
        value: 'crop_record_corrected',
        rationale: 'The curated record changed and the task was built from the old value.',
        reserved: null,
      },
      {
        value: 'agent_vetoed',
        rationale:
          'The review pass rejected the candidate. Only ever reached before a task exists.',
        reserved: null,
      },
      {
        value: 'planting_removed',
        rationale: 'The plant the task referred to is gone.',
        reserved: null,
      },
      { value: 'space_archived', rationale: 'The garden space was archived.', reserved: null },
      {
        value: 'space_rested',
        rationale:
          'The gardener rested the garden space, or a container in it, so its open tasks were closed.',
        reserved: null,
      },
      {
        value: 'account_purged',
        rationale:
          'Account deletion. The only reason written with `actor = system` in normal operation.',
        reserved: null,
      },
    ],
  },
  succession_habit: {
    name: 'succession_habit',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'succession_habit',
    ordered: false,
    summary:
      'Whether a crop is sown once a season or sown again and again through its own window. Every record answers it, because "this crop is not sown in succession" is a fact about the plant and not a field somebody forgot to fill in. The failure it exists to prevent is a first season that ends in week six: a gardener sows radish once, lifts it once, and the product has nothing left to say until autumn.',
    values: [
      {
        value: 'interval',
        rationale:
          "Sown again every so many days, for as long as the crop's own sowing window and the first autumn frost both allow. The gap is curated per crop in `sowing.succession_interval_days`, because it is a property of how fast the crop matures and how long it stays good, not a figure derived from days to maturity.",
        reserved: null,
      },
      {
        value: 'single_sowing',
        rationale:
          'One sowing a season. Either the plant crops over months from that one sowing, which is every fruiting crop in the set, or it occupies the whole season and a second sowing has nowhere to go. Sowing again would spend seed and bed space for nothing, so the product never asks for it.',
        reserved: null,
      },
    ],
  },
  sun_requirement: {
    name: 'sun_requirement',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'sun_requirement',
    ordered: true,
    summary:
      'How much direct sun the crop needs, as the standard horticultural band. Shared with `greenhouse.targets[].light_requirement` so a crop cannot want one thing outdoors and a different thing under glass.',
    values: [
      {
        value: 'full_sun',
        rationale: 'Six or more hours of direct sun. The band nearly every fruiting crop needs.',
        reserved: null,
      },
      {
        value: 'partial_sun',
        rationale:
          'Four to six hours, preferring the brighter end. Distinct from `partial_shade` because the two published bands overlap but the preference differs, and a curator reading a source that says one must not silently record the other.',
        reserved: null,
      },
      {
        value: 'partial_shade',
        rationale: 'Four to six hours, preferring the cooler end. Leafy crops that bolt in heat.',
        reserved: null,
      },
      {
        value: 'full_shade',
        rationale: 'Under four hours of direct sun. Nothing in the v1 edible set wants this.',
        reserved: 'Declared so the band scale is complete. Nothing in v1 uses it.',
      },
    ],
  },
  supply_kind: {
    name: 'supply_kind',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'supply_kind',
    ordered: false,
    summary:
      'The kinds of thing a gardener has to get hold of before a coming job can happen. Closed because the acquisition rule switches exhaustively on it: a value with no rule and no template would be a need the product knows about and never states. It is deliberately about supplies and never about where they come from.',
    values: [
      {
        value: 'seed',
        rationale:
          'Seed for a planting that is planned and not yet sown. Counted in plants rather than in packets, because the plant count is a figure the garden states and a packet count is one nobody publishes.',
        reserved: null,
      },
      {
        value: 'plant',
        rationale:
          'A plant somebody else raised, for a planting that begins part way along rather than at a seed. Counted in plants, the same way seed is, because that is the figure the garden states. Kept apart from `seed` because the two beginnings have different first tasks and different dates: seed is needed by the day sowing opens, and a bought plant is needed by the day hardening off starts, which is a fortnight earlier in the season than the day it goes in the ground.',
        reserved: null,
      },
      {
        value: 'growing_medium',
        rationale:
          'What a container is filled with, counted as the volume the container holds. Kept apart from `container` because a gardener who owns the pot still has to fill it, and the fill is the one that kills the crop when it is wrong.',
        reserved: null,
      },
      {
        value: 'support',
        rationale:
          "The stake, cane or trellis the crop's `support_required` names, counted one per plant. Kept apart from `container` because it is not what the plant grows in: it is what holds the plant up, and it has to be in the ground on the day the plant goes in rather than on the day the plant starts to lean, which is what makes it an acquisition rather than a later job.",
        reserved: null,
      },
      {
        value: 'container',
        rationale:
          'The pot, bag or bed itself, against the depth and volume the crop record states as a floor. Kept apart from `growing_medium` because the container is bought once and the fill is bought every season.',
        reserved:
          'Declared for the container readiness task, which the design system draws against the have-or-need mark on the container spec card. The acquisition rule does not emit it yet.',
      },
    ],
  },
  support_required: {
    name: 'support_required',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'support_required',
    ordered: false,
    summary:
      'What physical support the crop needs, which is also a space-planning input at recommendation time.',
    values: [
      { value: 'none', rationale: 'Stands up on its own.', reserved: null },
      { value: 'stake', rationale: 'A single short upright per plant.', reserved: null },
      {
        value: 'cane',
        rationale:
          'A tall single upright, usually bamboo, that the plant is tied to as it grows. Distinct from `stake` because it implies repeated tying-in tasks through the season rather than one job at planting.',
        reserved:
          'Declared for the climbing beans in a later pass. Every climbing bean in cultivation is the same species as the bush bean in this set, so a second record would clash with it on identity.',
      },
      {
        value: 'cage',
        rationale: 'A rigid surround the plant grows up through with no tying.',
        reserved:
          'Declared for the bush tomato types in crop tier 2. The cherry type in this set is staked.',
      },
      { value: 'trellis', rationale: 'A flat frame for a climber.', reserved: null },
      {
        value: 'netting',
        rationale: 'Mesh for a scrambling plant such as pea.',
        reserved: 'Declared for the soft fruit in crop tier 3.',
      },
      {
        value: 'wires',
        rationale: 'Horizontal wires on posts or a wall, for trained fruit.',
        reserved: 'Declared for the post-v1 fruit pass.',
      },
    ],
  },
  task_candidate_status: {
    name: 'task_candidate_status',
    scope: 'database',
    valueType: 'string',
    postgresType: 'task_candidate_status',
    ordered: false,
    summary:
      'How far a candidate got through the pipeline. Every drop is recorded rather than silently truncated, because silent truncation reads as "we covered everything" when it did not.',
    values: [
      {
        value: 'proposed',
        rationale: 'The generator emitted it. Nothing has judged it yet.',
        reserved: null,
      },
      {
        value: 'rejected',
        rationale: 'The blocking validator refused it, with a stated reason.',
        reserved: null,
      },
      { value: 'validated', rationale: 'It passed every check code can make.', reserved: null },
      {
        value: 'approved',
        rationale: 'The review pass allowed it. The only status promotion reads.',
        reserved: null,
      },
      {
        value: 'vetoed',
        rationale:
          'The review pass rejected it. Advisory and veto-only, so this is the only verdict a model can act on.',
        reserved: null,
      },
    ],
  },
  task_family: {
    name: 'task_family',
    scope: 'engine',
    valueType: 'string',
    postgresType: null,
    ordered: false,
    summary:
      'The kinds of task the deterministic generator can emit. A closed vocabulary because adding a family must break the compile at every site that has to handle it: the window table, the urgency ladder and the template catalogue all switch exhaustively on this value.',
    values: [
      {
        value: 'sow.indoor',
        rationale: 'Start seed under cover ahead of the last frost. Weather-independent.',
        reserved: null,
      },
      {
        value: 'sow.direct',
        rationale:
          'Sow into the final position outdoors. The window comes from climatology and the forecast only revalidates it.',
        reserved: null,
      },
      {
        value: 'sow.succession',
        rationale:
          'Sow the next batch of a crop already growing, so the harvest arrives a few at a time. Apart from `sow.direct` because it is anchored on the day the gardener last sowed rather than on the season, and because it sits a rung lower on the urgency ladder.',
        reserved: null,
      },
      {
        value: 'pot_on',
        rationale: 'Move a seedling into a larger container while still under cover.',
        reserved: null,
      },
      {
        value: 'harden_off',
        rationale: 'Acclimatise an indoor-raised plant over several days before it goes out.',
        reserved: null,
      },
      {
        value: 'transplant',
        rationale: 'Move a hardened plant into its final position.',
        reserved: null,
      },
      {
        value: 'graft',
        rationale:
          'Join a scion to a rootstock, after which the one plant lives where the rootstock is. It is a family of its own rather than a line in `transplant` because the two answer different questions about the same act: planting out moves a plant the gardener already has into the ground it will grow in, and this joins two plants into one and leaves it where the roots already are. It is the third family whose own act moves a plant between containers, beside potting on and planting out, and `MOVES_THE_PLANT_BY_FAMILY` is where all three are stated.',
        reserved:
          'Declared for the post-v1 tree-fruit pass, beside `grafted` in `propagation_method`. The template is written and the generator does not emit it: no curated record publishes a rootstock, and dating a graft would be the product inventing a figure no source states.',
      },
      {
        value: 'water.outdoor',
        rationale: 'Water an outdoor planting. Rain auto-satisfies it rather than cancelling it.',
        reserved: null,
      },
      {
        value: 'water.indoor',
        rationale:
          'Water an indoor planting. No rain, no forecast, so the cadence comes entirely from the record.',
        reserved: null,
      },
      {
        value: 'water.greenhouse',
        rationale:
          'Water under cover. Kept apart from `water.outdoor` because rain never lands on the plants and from `water.indoor` because interior temperature still drives demand.',
        reserved: null,
      },
      {
        value: 'frost.protect',
        rationale:
          'Cover, move or otherwise protect against a forecast frost. One of the two families that can reach urgency 5.',
        reserved: null,
      },
      {
        value: 'heat.protect',
        rationale:
          'Shade, water or harvest ahead of a forecast run of hot days. The other end of the same temperature range as `frost.protect`, and the other family that can reach urgency 5. Kept apart from it because the trigger is a run of days rather than one night, and because the crop record answers a different question for each: what frost does to this plant, and what heat does to it.',
        reserved: null,
      },
      {
        value: 'thin',
        rationale:
          'Remove surplus seedlings. A beginner will not know to do this and the crop fails quietly without it.',
        reserved: null,
      },
      { value: 'support', rationale: 'Stake, cane or tie in.', reserved: null },
      { value: 'prune.pinch', rationale: 'Remove side shoots or a growing tip.', reserved: null },
      {
        value: 'pollinate',
        rationale:
          'Say what has to reach the flowers before any fruit forms, on the crops that carry their two sexes in separate flowers. It is a family of its own rather than a line in the harvest family because it fires at flowering, weeks before there is anything to pick, and because it must never fire on a crop whose flowers are perfect.',
        reserved: null,
      },
      {
        value: 'light.adjust',
        rationale:
          'Move a plant or change a grow light, driven by daylength arithmetic rather than by a timer.',
        reserved: null,
      },
      {
        value: 'greenhouse.condition',
        rationale:
          'State the temperature, moisture and light band this plant needs in this space. Every number is a slot filled from the curated record and there is no free-text slot at all.',
        reserved: null,
      },
      {
        value: 'greenhouse.vent',
        rationale:
          'Open or close the greenhouse because the outdoor forecast implies an interior excursion. States the outdoor number and never an interior one.',
        reserved: 'Declared for slice 6b. The generator does not emit it yet.',
      },
      {
        value: 'greenhouse.read',
        rationale:
          'Ask the user for the one number the app cannot derive, and say why it is asking.',
        reserved: 'Declared for slice 6b. The generator does not emit it yet.',
      },
      {
        value: 'harvest',
        rationale: 'Pick or lift the crop. Repeats where the harvest method is a repeating one.',
        reserved: null,
      },
      {
        value: 'acquire',
        rationale:
          'Get hold of what a coming job needs, before it is needed. The one family dated backwards from another job rather than forwards from a stage, and the only one that names an item and a quantity rather than an action. Never a price, a shop or a link.',
        reserved: null,
      },
      {
        value: 'observe.confirm',
        rationale:
          'Ask a question whose answer the engine cannot obtain any other way. Germination, rainfall, whether a task was done.',
        reserved: null,
      },
      {
        value: 'end_of_life',
        rationale:
          'The planting is finished, and the gardener is the one who says so. The question this family writes is asked about a crop nothing else in the product can end: one picking ends the plants a picking takes and the first autumn frost ends a tender one, and a hardy crop nobody picked falls through both. Answering it stops the plan for that plant and offers to take it out of the garden as well, which are two different questions.',
        reserved: null,
      },
    ],
  },
  task_status: {
    name: 'task_status',
    scope: 'database',
    valueType: 'string',
    postgresType: 'task_status',
    ordered: false,
    summary: 'The only mutable field on a task. Five values, of which the MVP writes four.',
    values: [
      {
        value: 'pending',
        rationale:
          'Written but not yet visible to the user. Kept in the enumeration because removing a Postgres enum value is not supported and requires rebuilding the type.',
        reserved:
          'Reserved and unused. Promotion inserts directly as `released`, and a task whose window has not opened derives `scheduled` in the view, so nothing needs a `pending` row.',
      },
      {
        value: 'released',
        rationale: 'Live and visible. The only status a task is inserted with.',
        reserved: null,
      },
      { value: 'completed', rationale: 'The user did the work. Terminal.', reserved: null },
      {
        value: 'cancelled',
        rationale:
          'The task should not be done, because conditions changed or the record was corrected. Terminal.',
        reserved: null,
      },
      {
        value: 'expired',
        rationale:
          'The window closed without an answer. Terminal, and distinct from `cancelled` because one is a decision and the other is a silence.',
        reserved: null,
      },
    ],
  },
  task_window_state: {
    name: 'task_window_state',
    scope: 'engine',
    valueType: 'string',
    postgresType: null,
    ordered: true,
    summary:
      'Where a task sits relative to its own window at a supplied time. A pure function of the task and a clock, never of the wall clock, because a season that cannot be replayed cannot be tested. Nothing is written when a deadline passes: the state is derived.',
    values: [
      {
        value: 'scheduled',
        rationale: 'The window has not opened. Visible but not actionable.',
        reserved: null,
      },
      { value: 'open', rationale: 'Inside the window with more than a day left.', reserved: null },
      {
        value: 'approaching',
        rationale:
          'Inside the window with under a day left. The threshold at which a task becomes worth mentioning in a digest.',
        reserved: null,
      },
      {
        value: 'overdue',
        rationale:
          'Past the window and still released. Sits in the past on the timeline with no invented badge.',
        reserved: null,
      },
      {
        value: 'inactive',
        rationale: 'The task reached a terminal status, so its window no longer means anything.',
        reserved: null,
      },
    ],
  },
  temperature_source: {
    name: 'temperature_source',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'temperature_source',
    ordered: false,
    summary:
      "Where one of a forecast day's two stated temperatures came from. Recorded once for the minimum and once for the maximum, because the two fall back on their own and the minimum is the figure the frost warning turns on, so no later reader can mistake a single-model aggregate reading for the median of the national models. They are different numbers and were measured 6 C apart at Seoul on 14 August 2026.",
    values: [
      {
        value: 'multi_model_median',
        rationale:
          'The median of the national models that answered for that temperature on that day, which is what the live forecast path states whenever it can. The median is what the product chose over the aggregate, so this is the reading rather than a fallback from one.',
        reserved: null,
      },
      {
        value: 'aggregate',
        rationale:
          "Open-Meteo's own `best_match` series, which picks a different national model per location. The last resort for one temperature, taken only where no national model answered for that one, and recorded because a reader that treated it as a median would be reading one model as four. A live forecast day can carry it on either temperature on its own, the minimum included: a night no national model gave a minimum for keeps its place in the series and states the aggregate's own figure, and this label is the only thing on that row saying the figure is one model rather than four.",
        reserved: null,
      },
      {
        value: 'reanalysis',
        rationale:
          'The ERA5-Land and ERA5 archive, which reports what the temperature actually was rather than what it will be. What a recorded past day replayed as a stand-in carries on both of its temperatures, so it can never be read as a forecast.',
        reserved: null,
      },
    ],
  },
  temperature_unit: {
    name: 'temperature_unit',
    scope: 'database',
    valueType: 'string',
    postgresType: 'temperature_unit',
    ordered: false,
    summary:
      'Which scale a temperature is shown in. Storage is always Celsius; this decides presentation only. Held apart from unit_system, which governs length, area and volume, because they are independent account settings: mixing feet with Celsius is the normal Canadian reading and one combined setting cannot express it.',
    values: [
      {
        value: 'celsius',
        rationale: 'The storage scale, and what every curated crop record is written in.',
        reserved: null,
      },
      {
        value: 'fahrenheit',
        rationale: 'What the United States and Canada expect to read, and the default there.',
        reserved: null,
      },
    ],
  },
  time_period: {
    name: 'time_period',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'time_period',
    ordered: true,
    summary:
      'How often the amount of time a gardener stated comes round. It is the third part of a time investment, beside the amount and the unit, and it is what turns thirty minutes into a rate the planner can reason with rather than a quantity with no span under it. Ordered, shortest span first, because the set runs from a day to a year and every surface that offers it draws them in that order.',
    values: [
      {
        value: 'day',
        rationale:
          'Every day, which is the shortest period offered and the one that makes even a small amount into a large week: ten minutes a day is more than an hour a week.',
        reserved: null,
      },
      {
        value: 'week',
        rationale:
          'Every week, which is the period the planner itself counts in and the one every band this vocabulary supersedes was stated in, so it is where a gardener who answered before this existed lands.',
        reserved: null,
      },
      {
        value: 'every_two_weeks',
        rationale:
          "Every two weeks, which is what the list of 11 September 2026 called bi-weekly. The label states which of that word's two readings is meant, because bi-weekly is read as twice a week just as often and the list it was given in ascends.",
        reserved: null,
      },
      {
        value: 'month',
        rationale:
          'Every month, counted as a twelfth of a mean Gregorian year rather than as four weeks, so a month and a year agree with each other about how many months there are in one.',
        reserved: null,
      },
      {
        value: 'year',
        rationale:
          'Every year, which is the longest period offered and is the gardener saying their whole investment is one afternoon, once.',
        reserved: null,
      },
    ],
  },
  time_unit: {
    name: 'time_unit',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'time_unit',
    ordered: true,
    summary:
      'The unit an amount of gardening time is stated in. It is one third of what a gardener says about their time investment, the other two being the amount itself and the period it comes round on, and it decides what the number dial counts rather than how long the whole span is. Ordered, shortest first, because the two are one quantity at two scales and every surface that offers both draws them in that order.',
    values: [
      {
        value: 'minute',
        rationale:
          'Minutes, which is how a gardener says a short answer. Ten minutes a week is the smallest investment this product has ever planned against, and it is the unit every band below an hour was stated in.',
        reserved: null,
      },
      {
        value: 'hour',
        rationale:
          'Hours, which is how a gardener says a long one. Sixty minutes is an hour, so the minute dial stops below sixty and this is the only way to say an hour or more without stating a figure that reads as another unit.',
        reserved: null,
      },
    ],
  },
  unit_system: {
    name: 'unit_system',
    scope: 'database',
    valueType: 'string',
    postgresType: 'unit_system',
    ordered: false,
    summary:
      'Which system a length, an area or a volume is shown in. Storage is always metric; this decides presentation only, which is why no curated record ever carries an imperial number. Temperature is a separate setting, temperature_unit, because the two are chosen independently: a Canadian gardener routinely reads feet and Celsius together.',
    values: [
      {
        value: 'metric',
        rationale: 'Millimetres, centimetres, metres and litres. The storage unit.',
        reserved: null,
      },
      {
        value: 'imperial',
        rationale: 'Inches, feet and US gallons. What most of the launch market expects to read.',
        reserved: null,
      },
    ],
  },
  urgency: {
    name: 'urgency',
    scope: 'engine',
    valueType: 'integer',
    postgresType: null,
    ordered: true,
    summary:
      'How much it costs to miss the task. An integer enumeration on a fixed five-point scale, because urgency gates notification and a sixth level would silently escape the notification budget.',
    values: [
      {
        value: 1,
        rationale: 'Optional. Tidy up, read the thermometer. Never notifies.',
        reserved: null,
      },
      {
        value: 2,
        rationale:
          'Routine care inside a comfortable window. Watering, thinning, a greenhouse condition statement. Never notifies.',
        reserved: null,
      },
      {
        value: 3,
        rationale:
          'A window closing within 48 hours that matters this season. The floor for appearing in the daily digest.',
        reserved: null,
      },
      { value: 4, rationale: 'Loss within 72 hours. Digest, same day.', reserved: null },
      {
        value: 5,
        rationale:
          'Irreversible loss within 24 hours. The only level that bypasses the daily notification cap.',
        reserved: null,
      },
    ],
  },
  water_need: {
    name: 'water_need',
    scope: 'crop',
    valueType: 'string',
    postgresType: 'water_need',
    ordered: true,
    summary:
      'Coarse water demand, used for recommendation and for the container watering cadence. The actual volume is a number in the record and is range-checked, not enumerated, because a magnitude is not a vocabulary.',
    values: [
      {
        value: 'low',
        rationale: 'Tolerates drying between waterings. Established herbs.',
        reserved: null,
      },
      {
        value: 'moderate',
        rationale: 'Wants steady moisture, tolerates a short dry spell.',
        reserved: null,
      },
      {
        value: 'high',
        rationale: 'Checks or bolts if it dries out. Salad leaves, fruiting tomato.',
        reserved: null,
      },
    ],
  },
  weather_observation_source: {
    name: 'weather_observation_source',
    scope: 'database',
    valueType: 'string',
    postgresType: 'weather_observation_source',
    ordered: false,
    summary:
      "Where an observation came from. The user's answer overrides the grid for their own space, which is how the product closes the micro-climate gap without turning the user into a data-entry clerk.",
    values: [
      {
        value: 'grid',
        rationale: 'The gridded forecast or archive value for the cell.',
        reserved: null,
      },
      {
        value: 'user_confirmed',
        rationale:
          "The user answered a confirmation question. Authoritative for that space, because the user's input is the source of truth.",
        reserved: null,
      },
    ],
  },
  weekly_time_budget: {
    name: 'weekly_time_budget',
    scope: 'shared',
    valueType: 'string',
    postgresType: 'weekly_time_budget',
    ordered: true,
    summary:
      'How much time the gardener has in a week, as a band. No screen asks it any more: setup and settings both ask the amount, the unit and the period with the same control, which is what a profile has held since 12 September 2026, and nothing downstream reads the band. It stays as the way in for a simulated season run from the command line, and for reading back a band a phone stored before the question changed. The minutes a week it comes to are the only input that governs how many jobs the generator may hand one person in a week, and it never decides what they can grow. Ordered, low to high, because an unanswered question falls to the lowest band.',
    values: [
      {
        value: 'ten_minutes',
        rationale:
          'About ten minutes a week. Also where an unanswered or refused question lands, because everything this setting changes is a volume of work, so a wrong guess costs jobs rather than plants.',
        reserved: null,
      },
      {
        value: 'thirty_minutes',
        rationale:
          "About thirty minutes a week. The middle band of the three this vocabulary opened with, and the one the design system's own week of notifications is drawn against.",
        reserved: null,
      },
      {
        value: 'one_hour',
        rationale:
          'About an hour a week. Added on 5 September 2026, after a playtest, because the step from thirty minutes to the band above it doubled the work handed out and was the coarsest step in the product.',
        reserved: null,
      },
      {
        value: 'two_hours',
        rationale:
          'About two hours a week. The second of the two bands added that day, which is what makes the run from thirty minutes to the top an even climb rather than one jump.',
        reserved: null,
      },
      {
        value: 'hour_plus',
        rationale:
          'More than two hours a week. Open at the top rather than banded further, because ten jobs is the most this product will hand anybody in a week and a band above it would be the first one to bind on nothing: one bed with no band answered releases 19 jobs in its first week, measured on 5 September 2026, against the 21 the per-space day cap allows across seven days, so a weekly number past that withholds nothing the garden was going to offer. This supersedes the reason recorded here on 13 August 2026, that past an hour the caps that already exist bind first. That was measured and found false: every one of the five bands is the binding cap on a garden with work in it. The value keeps the spelling it shipped with on 13 August 2026, when it was the hour-and-upward band: a Postgres enum label is its own sort order and cannot be renamed by any additive statement, and every profile row that recorded it means the top band either way, so what changed on 5 September 2026 is the words a gardener reads and never the answer stored under them.',
        reserved: null,
      },
    ],
  },
  zone_source: {
    name: 'zone_source',
    scope: 'database',
    valueType: 'string',
    postgresType: 'zone_source',
    ordered: true,
    summary:
      'Where a hardiness zone came from. Ordered by authority. An official map beats a derived value wherever one exists, because a reanalysis grid cannot see an urban heat island and runs about half a zone cold.',
    values: [
      {
        value: 'usda_phzm',
        rationale: 'The USDA Plant Hardiness Zone Map, 2023 revision. US only. Public domain.',
        reserved: null,
      },
      {
        value: 'nrcan',
        rationale:
          'Natural Resources Canada plant hardiness zones. Canada only. Open Government Licence.',
        reserved: null,
      },
      {
        value: 'derived',
        rationale:
          'Computed from the mean annual extreme minimum temperature in a reanalysis archive. The fallback where no official map exists, and acceptable for a suitability warning rather than as a headline number.',
        reserved: null,
      },
    ],
  },
};
