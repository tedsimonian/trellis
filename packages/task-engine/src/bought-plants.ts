import type { Exposure } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { hardensOffIn } from './planting-out.js';

const BOUGHT_PLANT_FIELDS: readonly string[] = ['sowing.propagation_methods'];

const HARDENED_BOUGHT_PLANT_FIELDS: readonly string[] = [
  ...BOUGHT_PLANT_FIELDS,
  'sowing.hardening_off_days',
];

function hardeningIsStated(crop: CropRecord, exposure: Exposure): boolean {
  return !hardensOffIn(exposure) || crop.sowing.hardening_off_days !== undefined;
}

export function canBeBoughtAsPlants(crop: CropRecord, exposure: Exposure): boolean {
  if (crop.sowing.transplant_weeks_relative_to_last_frost === undefined) return false;
  const fields = hardensOffIn(exposure) ? HARDENED_BOUGHT_PLANT_FIELDS : BOUGHT_PLANT_FIELDS;
  return hardeningIsStated(crop, exposure) && silencingField(crop, fields) === null;
}
