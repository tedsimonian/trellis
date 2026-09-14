import type { CropRecord, CropSource, CuratedRange } from '@trellis/crop-schema';

type CropConflict = CropRecord['suitability']['conflicts'][number];

const NOT_CURATED = null;

const FIRST_STAGE_ORDINAL = 1;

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

export interface CropConflictRow {
  readonly field_group: string;
  readonly field: string;
  readonly resolution: string;
  readonly note: string;
}

export type CropChildRow =
  CropStageRow | CropGreenhouseTargetRow | CropProblemRow | CropSourceRow | CropConflictRow;

export interface CropRowSet {
  readonly crop: CropRow;
  readonly stages: readonly CropStageRow[];
  readonly greenhouseTargets: readonly CropGreenhouseTargetRow[];
  readonly problems: readonly CropProblemRow[];
  readonly sources: readonly CropSourceRow[];
  readonly conflicts: readonly CropConflictRow[];
}

function minimumOf(range: CuratedRange | undefined): number | null {
  return range?.min ?? null;
}

function maximumOf(range: CuratedRange | undefined): number | null {
  return range?.max ?? null;
}

interface CitedGroup {
  readonly fieldGroup: string;
  readonly sources: readonly CropSource[];
  readonly conflicts: readonly CropConflict[];
}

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
