import {
  CONTAINER_DEPTH_CM_BOUND,
  CONTAINER_VOLUME_L_BOUND,
  DAILY_LIGHT_HOURS_BOUND,
  DAYS_TO_MATURITY_BOUND,
  FROST_RELATIVE_WEEKS_BOUND,
  GERMINATION_DAYS_BOUND,
  HARDENING_OFF_DAYS_BOUND,
  HARVEST_WINDOW_DAYS_BOUND,
  HEAT_ONSET_C_BOUND,
  MEDIUM_PH_BOUND,
  SOW_DEPTH_MM_BOUND,
  SOW_DEPTH_MM_BY_CATEGORY,
  SPACING_CM_BOUND,
  STAGE_DURATION_DAYS_BOUND,
  SUCCESSION_INTERVAL_DAYS_BOUND,
  TASK_CADENCE_DAYS_BOUND,
  TEMPERATURE_C_BOUND,
  WATER_L_PER_PLANT_BOUND,
  WATER_MM_PER_WEEK_BOUND,
  type Bound,
} from '../bounds.js';
import type { LintIssue } from './lint-issue.js';
import type { CropRecord, CropStage, CuratedRange, GreenhouseTarget } from '../schema.js';

type BoundedValue = number | CuratedRange | undefined;

interface FieldBound<Source> {
  readonly path: string;
  readonly read: (source: Source) => BoundedValue;
  readonly bound: Bound;
}

function checkBound(
  issues: LintIssue[],
  crop: string,
  path: string,
  value: number | undefined,
  bound: Bound,
): void {
  if (value === undefined) return;
  if (value < bound.min || value > bound.max) {
    issues.push({
      rule: 'bounds',
      crop,
      path,
      message: `${String(value)} is outside the plausible range ${String(bound.min)} to ${String(bound.max)}. ${bound.hint}`,
    });
  }
}

function checkBoundedValue(
  issues: LintIssue[],
  crop: string,
  path: string,
  value: BoundedValue,
  bound: Bound,
): void {
  if (typeof value === 'object') {
    checkBound(issues, crop, `${path}.min`, value.min, bound);
    checkBound(issues, crop, `${path}.max`, value.max, bound);
    return;
  }
  checkBound(issues, crop, path, value, bound);
}

function checkFieldBounds<Source>(
  issues: LintIssue[],
  crop: string,
  prefix: string,
  source: Source,
  fieldBounds: readonly FieldBound<Source>[],
): void {
  for (const { path, read, bound } of fieldBounds) {
    checkBoundedValue(issues, crop, `${prefix}${path}`, read(source), bound);
  }
}

const RECORD_FIELD_BOUNDS: readonly FieldBound<CropRecord>[] = [
  {
    path: 'suitability.sun_hours_min',
    read: (record) => record.suitability.sun_hours_min,
    bound: DAILY_LIGHT_HOURS_BOUND,
  },
  {
    path: 'suitability.container_depth_min_cm',
    read: (record) => record.suitability.container_depth_min_cm,
    bound: CONTAINER_DEPTH_CM_BOUND,
  },
  {
    path: 'suitability.container_volume_min_l',
    read: (record) => record.suitability.container_volume_min_l,
    bound: CONTAINER_VOLUME_L_BOUND,
  },
  { path: 'medium.ph', read: (record) => record.medium.ph, bound: MEDIUM_PH_BOUND },
  {
    path: 'sowing.sow_outdoor_weeks_relative_to_last_frost',
    read: (record) => record.sowing.sow_outdoor_weeks_relative_to_last_frost,
    bound: FROST_RELATIVE_WEEKS_BOUND,
  },
  {
    path: 'sowing.sow_indoor_weeks_before_transplant',
    read: (record) => record.sowing.sow_indoor_weeks_before_transplant,
    bound: FROST_RELATIVE_WEEKS_BOUND,
  },
  {
    path: 'sowing.transplant_weeks_relative_to_last_frost',
    read: (record) => record.sowing.transplant_weeks_relative_to_last_frost,
    bound: FROST_RELATIVE_WEEKS_BOUND,
  },
  {
    path: 'sowing.soil_temp_germination_min_c',
    read: (record) => record.sowing.soil_temp_germination_min_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'sowing.soil_temp_germination_optimal_c',
    read: (record) => record.sowing.soil_temp_germination_optimal_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'sowing.soil_temp_germination_max_c',
    read: (record) => record.sowing.soil_temp_germination_max_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'sowing.succession_interval_days',
    read: (record) => record.sowing.succession_interval_days,
    bound: SUCCESSION_INTERVAL_DAYS_BOUND,
  },
  {
    path: 'sowing.sow_depth_mm',
    read: (record) => record.sowing.sow_depth_mm,
    bound: SOW_DEPTH_MM_BOUND,
  },
  {
    path: 'sowing.germination_days',
    read: (record) => record.sowing.germination_days,
    bound: GERMINATION_DAYS_BOUND,
  },
  {
    path: 'sowing.hardening_off_days',
    read: (record) => record.sowing.hardening_off_days,
    bound: HARDENING_OFF_DAYS_BOUND,
  },
  {
    path: 'sowing.days_to_maturity',
    read: (record) => record.sowing.days_to_maturity,
    bound: DAYS_TO_MATURITY_BOUND,
  },
  {
    path: 'sowing.sow_spacing_cm',
    read: (record) => record.sowing.sow_spacing_cm,
    bound: SPACING_CM_BOUND,
  },
  {
    path: 'sowing.spacing_in_row_cm',
    read: (record) => record.sowing.spacing_in_row_cm,
    bound: SPACING_CM_BOUND,
  },
  {
    path: 'sowing.row_spacing_cm',
    read: (record) => record.sowing.row_spacing_cm,
    bound: SPACING_CM_BOUND,
  },
  {
    path: 'sowing.block_spacing_cm',
    read: (record) => record.sowing.block_spacing_cm,
    bound: SPACING_CM_BOUND,
  },
  {
    path: 'water.water_mm_per_week',
    read: (record) => record.water.water_mm_per_week,
    bound: WATER_MM_PER_WEEK_BOUND,
  },
  {
    path: 'water.water_l_per_plant_per_watering',
    read: (record) => record.water.water_l_per_plant_per_watering,
    bound: WATER_L_PER_PLANT_BOUND,
  },
  {
    path: 'harvest.harvest_window_days',
    read: (record) => record.harvest.harvest_window_days,
    bound: HARVEST_WINDOW_DAYS_BOUND,
  },
  {
    path: 'heat.day_max_temp_c',
    read: (record) => record.heat?.day_max_temp_c,
    bound: HEAT_ONSET_C_BOUND,
  },
  {
    path: 'heat.night_min_temp_c',
    read: (record) => record.heat?.night_min_temp_c,
    bound: HEAT_ONSET_C_BOUND,
  },
];

const STAGE_FIELD_BOUNDS: readonly FieldBound<CropStage>[] = [
  {
    path: 'typical_duration_days',
    read: (stage) => stage.typical_duration_days,
    bound: STAGE_DURATION_DAYS_BOUND,
  },
  {
    path: 'water_mm_per_week',
    read: (stage) => stage.water_mm_per_week,
    bound: WATER_MM_PER_WEEK_BOUND,
  },
  {
    path: 'task_cadence_days',
    read: (stage) => stage.task_cadence_days,
    bound: TASK_CADENCE_DAYS_BOUND,
  },
];

const GREENHOUSE_TARGET_FIELD_BOUNDS: readonly FieldBound<GreenhouseTarget>[] = [
  {
    path: 'air_temp_day_c',
    read: (target) => target.air_temp_day_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'air_temp_night_c',
    read: (target) => target.air_temp_night_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'damage_temp_min_c',
    read: (target) => target.damage_temp_min_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'ventilation_trigger_temp_c',
    read: (target) => target.ventilation_trigger_temp_c,
    bound: TEMPERATURE_C_BOUND,
  },
  {
    path: 'daily_light_hours_min',
    read: (target) => target.daily_light_hours_min,
    bound: DAILY_LIGHT_HOURS_BOUND,
  },
];

export function lintBounds(record: CropRecord): LintIssue[] {
  const issues: LintIssue[] = [];
  const crop = record.slug;

  checkFieldBounds(issues, crop, '', record, RECORD_FIELD_BOUNDS);
  record.stages.forEach((stage, index) => {
    checkFieldBounds(issues, crop, `stages[${String(index)}].`, stage, STAGE_FIELD_BOUNDS);
  });
  record.greenhouse.targets.forEach((target, index) => {
    const prefix = `greenhouse.targets[${String(index)}].`;
    checkFieldBounds(issues, crop, prefix, target, GREENHOUSE_TARGET_FIELD_BOUNDS);
  });
  checkBoundedValue(
    issues,
    crop,
    'sowing.sow_depth_mm',
    record.sowing.sow_depth_mm,
    SOW_DEPTH_MM_BY_CATEGORY[record.crop_category],
  );

  return issues;
}
