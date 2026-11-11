import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';

import type { IndoorSowWindow, SowWindow, SowWindowDating } from './dates.js';

const MATURITY_SPAN_KEY = 'days_to_maturity';

const MATURITY_SPAN_FIELD = `sowing.${MATURITY_SPAN_KEY}`;

function citesTheSpan(crop: CropRecord, window: SowWindow): boolean {
  if (window.dating === 'matures_before_frost') return true;
  if (crop.sowing.days_to_maturity_basis !== 'sowing') return false;
  return fieldConfidence(crop.sowing, MATURITY_SPAN_KEY) !== 'low';
}

export function sowDirectFields(crop: CropRecord, window: SowWindow): readonly string[] {
  return [
    ...SOW_DIRECT_FIELDS,
    ...(citesTheSpan(crop, window) ? [MATURITY_SPAN_FIELD] : []),
    ...LATE_SOW_FIELDS_BY_DATING[window.dating],
  ];
}

const SOW_DIRECT_FIELDS: readonly string[] = [
  'sowing.sow_outdoor_weeks_relative_to_last_frost',
  'sowing.sow_depth_mm',
  'sowing.sow_spacing_cm',
  'sowing.spacing_in_row_cm',
  'sowing.soil_temp_germination_min_c',
];

const LATE_SOW_FIELDS: readonly string[] = ['sowing.late_sowing_habit', 'sowing.succession_habit'];

const EMERGENCE_FIELD = 'sowing.germination_days';

export const LATE_SOW_FIELDS_BY_DATING: Record<SowWindowDating, readonly string[]> = {
  curated_band: [],
  matures_before_frost: LATE_SOW_FIELDS,
  overwinters: [...LATE_SOW_FIELDS, EMERGENCE_FIELD],
  chosen_after_the_window_shut: [],
  frost_free_here: [],
};

const SOW_INDOOR_FIELDS: readonly string[] = [
  'sowing.sow_indoor_weeks_before_transplant',
  'sowing.transplant_weeks_relative_to_last_frost',
  'sowing.sow_depth_mm',
];

const SOW_INDOOR_WITHOUT_A_PLANT_OUT_FIELDS: readonly string[] = [
  'sowing.sow_indoor_weeks_before_transplant',
  'sowing.sow_depth_mm',
];

export function sowIndoorFields(window: IndoorSowWindow): readonly string[] {
  return window.plantOut === null ? SOW_INDOOR_WITHOUT_A_PLANT_OUT_FIELDS : SOW_INDOOR_FIELDS;
}
