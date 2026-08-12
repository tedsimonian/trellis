import type { CropRecord, CropSource, CuratedRange } from '@trellis/crop-schema';

/** One disagreement between sources, as the record states it. */
type CropConflict = CropRecord['suitability']['conflicts'][number];

/**
 * What a column holds when the curated record answers no field for it.
 *
 * Three columns on `crops` are shaped for a value the record does not state,
 * because the table was written before the record's own shape settled:
 *
 * - `sow_indoor_weeks_before_last_frost_min` and `_max`. The record states the
 *   lead before transplanting and the transplant date relative to the last
 *   frost as two separate cited figures, because that is how the sources
 *   publish them. Combining them is arithmetic the engine already does, in
 *   `packages/task-engine/src/dates.ts`, against a climate cell; a second copy
 *   of it flattened into a column would be a derived figure with nothing to
 *   keep it honest.
 * - `soil_temp_germination_optimal_c` and `water_mm_per_week`. Both are a band
 *   on the record and one number in the column. Writing the bottom, the top or
 *   a midpoint would state a figure no source published, which the record's own
 *   `rangeSchema` forbids outright.
 *
 * Nothing is lost by leaving them null: the whole validated record travels in
 * `document`, which is what that column exists for. Reshaping the three columns
 * into ranges is a migration, and a migration is the captain's call rather than
 * this command's.
 */
const NOT_CURATED = null;

/**
 * Where a stage sits on the spine, counted from one.
 *
 * The primary key of `crop_stages` is the crop and this number, so it has to be
 * the position rather than anything read off the stage. One-based because
 * "ordinal" is read as first, second, third by anyone querying the table by
 * hand.
 */
const FIRST_STAGE_ORDINAL = 1;

/** The `crops` row, less the identity Postgres assigns. */
export interface CropRow {
  readonly slug: string;
  readonly published_version: number;
  readonly common_name: string;
  readonly scientific_name: string;
  readonly gbif_usage_key: number | null;
  readonly crop_family: string;
  readonly crop_category: string;
  readonly lifecycle: string;
  readonly difficulty: number;
  readonly sun_requirement: string;
  readonly sun_hours_min: number;
  readonly frost_tolerance: string;
  readonly container_suitable: boolean;
  readonly container_depth_min_cm: number | null;
  readonly container_kinds: readonly string[];
  readonly indoor_viable: string;
  readonly daylength_sensitivity: string;
  readonly support_required: string;
  readonly suitability_confidence: string;
  readonly propagation_methods: readonly string[];
  readonly sow_outdoor_weeks_rel_last_frost_min: number | null;
  readonly sow_outdoor_weeks_rel_last_frost_max: number | null;
  readonly sow_indoor_weeks_before_last_frost_min: number | null;
  readonly sow_indoor_weeks_before_last_frost_max: number | null;
  readonly soil_temp_germination_min_c: number | null;
  readonly soil_temp_germination_optimal_c: number | null;
  readonly sow_depth_mm_min: number | null;
  readonly sow_depth_mm_max: number | null;
  readonly germination_days_min: number | null;
  readonly germination_days_max: number | null;
  readonly hardening_off_days_min: number | null;
  readonly hardening_off_days_max: number | null;
  readonly days_to_maturity_min: number | null;
  readonly days_to_maturity_max: number | null;
  readonly days_to_maturity_basis: string;
  readonly sow_spacing_cm_min: number | null;
  readonly sow_spacing_cm_max: number | null;
  readonly spacing_in_row_cm_min: number | null;
  readonly spacing_in_row_cm_max: number | null;
  readonly sowing_confidence: string;
  readonly water_need: string;
  readonly water_mm_per_week: number | null;
  readonly water_l_per_plant_per_watering: number | null;
  readonly water_confidence: string;
  readonly harvest_method: string;
  readonly harvest_window_days_min: number | null;
  readonly harvest_window_days_max: number | null;
  readonly harvest_confidence: string;
  readonly document: CropRecord;
  readonly last_reviewed: string;
}

/** One row of `crop_stages`, less the crop it belongs to. */
export interface CropStageRow {
  readonly ordinal: number;
  readonly stage_key: string;
  readonly duration_days_min: number | null;
  readonly duration_days_max: number | null;
  readonly water_mm_per_week: number | null;
  readonly frost_tolerance_at_stage: string;
  readonly task_cadence_days: number | null;
  readonly actions: readonly string[];
  readonly recurring: boolean;
  readonly year_index: number | null;
}

/** One row of `crop_greenhouse_targets`, less the crop it belongs to. */
export interface CropGreenhouseTargetRow {
  readonly stage_key: string;
  readonly air_temp_day_min_c: number;
  readonly air_temp_day_max_c: number;
  readonly air_temp_night_min_c: number;
  readonly air_temp_night_max_c: number;
  readonly damage_temp_min_c: number;
  readonly humidity_band: string;
  readonly light_requirement: string;
  readonly daily_light_hours_min: number;
  readonly ventilation_trigger_temp_c: number;
  readonly confidence: string;
}

/** One row of `crop_problems`, less the crop it belongs to. */
export interface CropProblemRow {
  readonly kind: string;
  readonly name: string;
  readonly eppo_code: string | null;
  readonly symptoms: readonly string[];
  readonly stages_affected: readonly string[];
  readonly conditions_that_favour_it: string | null;
  readonly response_template_id: string | null;
  readonly severity: string;
}

/** One row of `crop_sources`, less the crop it belongs to. */
export interface CropSourceRow {
  readonly field_group: string;
  readonly tier: number;
  readonly publisher: string;
  readonly title: string;
  readonly url: string;
  readonly read_on: string;
  readonly curator: string;
  readonly locator: string;
}

/** One row of `crop_conflicts`, less the crop it belongs to. */
export interface CropConflictRow {
  readonly field_group: string;
  readonly field: string;
  readonly resolution: string;
  readonly note: string;
}

/**
 * Any row that hangs off a crop.
 *
 * Named so the write path can talk about "a crop's child rows" once rather than
 * five times, because what it does to each of the five tables is identical.
 */
export type CropChildRow =
  CropStageRow | CropGreenhouseTargetRow | CropProblemRow | CropSourceRow | CropConflictRow;

/** Everything one curated record becomes, across the six tables it fills. */
export interface CropRowSet {
  readonly crop: CropRow;
  readonly stages: readonly CropStageRow[];
  readonly greenhouseTargets: readonly CropGreenhouseTargetRow[];
  readonly problems: readonly CropProblemRow[];
  readonly sources: readonly CropSourceRow[];
  readonly conflicts: readonly CropConflictRow[];
}

/**
 * The bottom of a curated band, or null where the record states no band.
 *
 * @param range - The band, when the record carries one.
 * @returns The minimum, or null.
 */
function minimumOf(range: CuratedRange | undefined): number | null {
  return range?.min ?? null;
}

/**
 * The top of a curated band, or null where the record states no band.
 *
 * @param range - The band, when the record carries one.
 * @returns The maximum, or null.
 */
function maximumOf(range: CuratedRange | undefined): number | null {
  return range?.max ?? null;
}

/** One field group's provenance, named the way `crop_sources.field_group` names it. */
interface CitedGroup {
  readonly fieldGroup: string;
  readonly sources: readonly CropSource[];
  readonly conflicts: readonly CropConflict[];
}

/**
 * Every field group on a record that carries references, named by its own key.
 *
 * The name is the record's key rather than a second vocabulary, because that is
 * already how a citation is written everywhere else: the task engine cites
 * `sowing.sow_indoor_weeks_before_transplant`, and the group is the first
 * segment of that path.
 *
 * A group the record leaves null contributes nothing rather than an empty row,
 * because a null group is a statement that nobody published a figure and an
 * empty citation list would read as one that was never looked at.
 *
 * `regional_overrides` is deliberately absent. Its references support a claim
 * about one region rather than about the crop, and `crop_sources` carries no
 * column for the scope that would say which. Flattening them in would file a
 * regional reference as a reference for every gardener, so they stay in
 * `document` until the table has somewhere to put the scope.
 *
 * @param record - The curated record.
 * @returns Each group that carries references, in the record's own order.
 */
function citedGroups(record: CropRecord): readonly CitedGroup[] {
  const groups: CitedGroup[] = [
    {
      fieldGroup: 'suitability',
      sources: record.suitability.sources,
      conflicts: record.suitability.conflicts,
    },
    { fieldGroup: 'medium', sources: record.medium.sources, conflicts: record.medium.conflicts },
    { fieldGroup: 'sowing', sources: record.sowing.sources, conflicts: record.sowing.conflicts },
    { fieldGroup: 'water', sources: record.water.sources, conflicts: record.water.conflicts },
    { fieldGroup: 'harvest', sources: record.harvest.sources, conflicts: record.harvest.conflicts },
    {
      fieldGroup: 'greenhouse',
      sources: record.greenhouse.sources,
      conflicts: record.greenhouse.conflicts,
    },
  ];
  if (record.training !== null) {
    groups.push({
      fieldGroup: 'training',
      sources: record.training.sources,
      conflicts: record.training.conflicts,
    });
  }
  if (record.heat !== null) {
    groups.push({
      fieldGroup: 'heat',
      sources: record.heat.sources,
      conflicts: record.heat.conflicts,
    });
  }
  if (record.perennial !== null) {
    groups.push({ fieldGroup: 'perennial', sources: record.perennial.sources, conflicts: [] });
  }
  return groups;
}

/**
 * Turns one curated record into the rows the six crop tables hold.
 *
 * Pure, so the mapping is testable without a database, and total, so a field
 * the record does not answer becomes an explicit null rather than an absent
 * key. Every figure here is copied from the record; nothing is derived,
 * averaged or defaulted. See `NOT_CURATED` for the three columns no curated
 * field answers.
 *
 * @param record - A record that has already passed the schema and the linter.
 * @returns The rows for this crop, less the identity Postgres assigns.
 */
export function rowsForCrop(record: CropRecord): CropRowSet {
  const { suitability, sowing, water, harvest } = record;

  const crop: CropRow = {
    slug: record.slug,
    published_version: record.version,
    common_name: record.common_name,
    scientific_name: record.scientific_name,
    gbif_usage_key: record.gbif_usage_key ?? null,
    crop_family: record.crop_family,
    crop_category: record.crop_category,
    lifecycle: record.lifecycle,
    difficulty: record.difficulty,

    sun_requirement: suitability.sun_requirement,
    sun_hours_min: suitability.sun_hours_min,
    frost_tolerance: suitability.frost_tolerance,
    container_suitable: suitability.container_suitable,
    container_depth_min_cm: suitability.container_depth_min_cm ?? null,
    container_kinds: suitability.container_kinds,
    indoor_viable: suitability.indoor_viable,
    daylength_sensitivity: suitability.daylength_sensitivity,
    support_required: suitability.support_required,
    suitability_confidence: suitability.confidence,

    propagation_methods: sowing.propagation_methods,
    sow_outdoor_weeks_rel_last_frost_min: minimumOf(
      sowing.sow_outdoor_weeks_relative_to_last_frost,
    ),
    sow_outdoor_weeks_rel_last_frost_max: maximumOf(
      sowing.sow_outdoor_weeks_relative_to_last_frost,
    ),
    sow_indoor_weeks_before_last_frost_min: NOT_CURATED,
    sow_indoor_weeks_before_last_frost_max: NOT_CURATED,
    soil_temp_germination_min_c: sowing.soil_temp_germination_min_c ?? null,
    soil_temp_germination_optimal_c: NOT_CURATED,
    sow_depth_mm_min: minimumOf(sowing.sow_depth_mm),
    sow_depth_mm_max: maximumOf(sowing.sow_depth_mm),
    germination_days_min: minimumOf(sowing.germination_days),
    germination_days_max: maximumOf(sowing.germination_days),
    hardening_off_days_min: minimumOf(sowing.hardening_off_days),
    hardening_off_days_max: maximumOf(sowing.hardening_off_days),
    days_to_maturity_min: minimumOf(sowing.days_to_maturity),
    days_to_maturity_max: maximumOf(sowing.days_to_maturity),
    days_to_maturity_basis: sowing.days_to_maturity_basis,
    sow_spacing_cm_min: minimumOf(sowing.sow_spacing_cm),
    sow_spacing_cm_max: maximumOf(sowing.sow_spacing_cm),
    spacing_in_row_cm_min: minimumOf(sowing.spacing_in_row_cm),
    spacing_in_row_cm_max: maximumOf(sowing.spacing_in_row_cm),
    sowing_confidence: sowing.confidence,

    water_need: water.water_need,
    water_mm_per_week: NOT_CURATED,
    water_l_per_plant_per_watering: water.water_l_per_plant_per_watering ?? null,
    water_confidence: water.confidence,

    harvest_method: harvest.harvest_method,
    harvest_window_days_min: minimumOf(harvest.harvest_window_days),
    harvest_window_days_max: maximumOf(harvest.harvest_window_days),
    harvest_confidence: harvest.confidence,

    document: record,
    last_reviewed: record.last_reviewed,
  };

  const stages = record.stages.map((stage, index): CropStageRow => ({
    ordinal: index + FIRST_STAGE_ORDINAL,
    stage_key: stage.stage_key,
    duration_days_min: minimumOf(stage.typical_duration_days),
    duration_days_max: maximumOf(stage.typical_duration_days),
    water_mm_per_week: stage.water_mm_per_week ?? null,
    frost_tolerance_at_stage: stage.frost_tolerance_at_stage,
    task_cadence_days: stage.task_cadence_days ?? null,
    actions: stage.actions,
    recurring: stage.recurring,
    year_index: stage.year_index,
  }));

  const greenhouseTargets = record.greenhouse.targets.map((target): CropGreenhouseTargetRow => ({
    stage_key: target.stage_key,
    air_temp_day_min_c: target.air_temp_day_c.min,
    air_temp_day_max_c: target.air_temp_day_c.max,
    air_temp_night_min_c: target.air_temp_night_c.min,
    air_temp_night_max_c: target.air_temp_night_c.max,
    damage_temp_min_c: target.damage_temp_min_c,
    humidity_band: target.humidity_band,
    light_requirement: target.light_requirement,
    daily_light_hours_min: target.daily_light_hours_min,
    ventilation_trigger_temp_c: target.ventilation_trigger_temp_c,
    confidence: target.confidence,
  }));

  const problems = record.problems.map((problem): CropProblemRow => ({
    kind: problem.kind,
    name: problem.name,
    eppo_code: problem.eppo_code ?? null,
    symptoms: problem.symptoms,
    stages_affected: problem.stages_affected,
    conditions_that_favour_it: problem.conditions_that_favour_it ?? null,
    response_template_id: problem.response_template_id ?? null,
    severity: problem.severity,
  }));

  const groups = citedGroups(record);
  const sources = groups.flatMap((group) =>
    group.sources.map((source): CropSourceRow => ({
      field_group: group.fieldGroup,
      tier: source.tier,
      publisher: source.publisher,
      title: source.title,
      url: source.url,
      read_on: source.read_on,
      curator: source.curator,
      locator: source.locator,
    })),
  );
  const conflicts = groups.flatMap((group) =>
    group.conflicts.map((conflict): CropConflictRow => ({
      field_group: group.fieldGroup,
      field: conflict.field,
      resolution: conflict.resolution,
      note: conflict.note,
    })),
  );

  return { crop, stages, greenhouseTargets, problems, sources, conflicts };
}
