import type { InsertRow } from '@trellis/db/database';
import { asJson } from '@trellis/db/postgrest';
import {
  provenanceGroupsOf,
  type CropRecord,
  type CropSource,
  type CuratedRange,
} from '@trellis/crop-schema';

type CropConflict = CropRecord['suitability']['conflicts'][number];

const NOT_CURATED = null;

const FIRST_STAGE_ORDINAL = 1;

export type CropRow = InsertRow<'crops'>;

export type CropStageRow = Omit<InsertRow<'crop_stages'>, 'crop_id'>;

export type CropGreenhouseTargetRow = Omit<InsertRow<'crop_greenhouse_targets'>, 'crop_id'>;

export type CropProblemRow = Omit<InsertRow<'crop_problems'>, 'crop_id'>;

export type CropSourceRow = Omit<InsertRow<'crop_sources'>, 'crop_id'>;

export type CropConflictRow = Omit<InsertRow<'crop_conflicts'>, 'crop_id'>;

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
    ...provenanceGroupsOf(record).map(({ key, group }) => ({
      fieldGroup: key,
      sources: group.sources,
      conflicts: group.conflicts,
    })),
    {
      fieldGroup: 'greenhouse',
      sources: record.greenhouse.sources,
      conflicts: record.greenhouse.conflicts,
    },
  ];
  if (record.perennial !== null) {
    groups.push({ fieldGroup: 'perennial', sources: record.perennial.sources, conflicts: [] });
  }
  return groups;
}

function identityColumns(record: CropRecord) {
  return {
    slug: record.slug,
    published_version: record.version,
    common_name: record.common_name,
    scientific_name: record.scientific_name,
    gbif_usage_key: record.gbif_usage_key ?? null,
    crop_family: record.crop_family,
    crop_category: record.crop_category,
    lifecycle: record.lifecycle,
    difficulty: record.difficulty,
  } satisfies Partial<CropRow>;
}

function suitabilityColumns({ suitability }: CropRecord) {
  return {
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
  } satisfies Partial<CropRow>;
}

function sowingColumns({ sowing }: CropRecord) {
  return {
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
  } satisfies Partial<CropRow>;
}

function waterColumns({ water }: CropRecord) {
  return {
    water_need: water.water_need,
    water_mm_per_week: NOT_CURATED,
    water_l_per_plant_per_watering: water.water_l_per_plant_per_watering ?? null,
    water_confidence: water.confidence,
  } satisfies Partial<CropRow>;
}

function harvestColumns({ harvest }: CropRecord) {
  return {
    harvest_method: harvest.harvest_method,
    harvest_window_days_min: minimumOf(harvest.harvest_window_days),
    harvest_window_days_max: maximumOf(harvest.harvest_window_days),
    harvest_confidence: harvest.confidence,
  } satisfies Partial<CropRow>;
}

function cropRow(record: CropRecord): CropRow {
  return {
    ...identityColumns(record),
    ...suitabilityColumns(record),
    ...sowingColumns(record),
    ...waterColumns(record),
    ...harvestColumns(record),
    document: asJson(record),
    last_reviewed: record.last_reviewed,
  };
}

function stageRows(record: CropRecord): readonly CropStageRow[] {
  return record.stages.map((stage, index): CropStageRow => ({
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
}

function greenhouseTargetRows(record: CropRecord): readonly CropGreenhouseTargetRow[] {
  return record.greenhouse.targets.map((target): CropGreenhouseTargetRow => ({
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
}

function problemRows(record: CropRecord): readonly CropProblemRow[] {
  return record.problems.map((problem): CropProblemRow => ({
    kind: problem.kind,
    name: problem.name,
    eppo_code: problem.eppo_code ?? null,
    symptoms: problem.symptoms,
    stages_affected: problem.stages_affected,
    conditions_that_favour_it: problem.conditions_that_favour_it ?? null,
    response_template_id: problem.response_template_id ?? null,
    severity: problem.severity,
  }));
}

function sourceRows(record: CropRecord): readonly CropSourceRow[] {
  return citedGroups(record).flatMap((group) =>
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
}

function conflictRows(record: CropRecord): readonly CropConflictRow[] {
  return citedGroups(record).flatMap((group) =>
    group.conflicts.map((conflict): CropConflictRow => ({
      field_group: group.fieldGroup,
      field: conflict.field,
      resolution: conflict.resolution,
      note: conflict.note,
    })),
  );
}

export function rowsForCrop(record: CropRecord): CropRowSet {
  return {
    crop: cropRow(record),
    stages: stageRows(record),
    greenhouseTargets: greenhouseTargetRows(record),
    problems: problemRows(record),
    sources: sourceRows(record),
    conflicts: conflictRows(record),
  };
}
