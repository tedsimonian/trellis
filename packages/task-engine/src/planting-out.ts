import { keepsAnOutdoorSeason, type Exposure, type GrowingPlace } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';

const PLANT_OUT_DATE_FIELD = 'sowing.transplant_weeks_relative_to_last_frost';

const HARDENING_FIELD = 'sowing.hardening_off_days';

const PLANT_OUT_SPACING_FIELD = 'sowing.spacing_in_row_cm';

const PLANT_OUT_FIELDS: readonly string[] = [PLANT_OUT_DATE_FIELD, PLANT_OUT_SPACING_FIELD];

const HARDENED_PLANT_OUT_FIELDS: readonly string[] = [
  PLANT_OUT_DATE_FIELD,
  HARDENING_FIELD,
  PLANT_OUT_SPACING_FIELD,
];

export function plantOutFields(hardensOff: boolean): readonly string[] {
  return hardensOff ? HARDENED_PLANT_OUT_FIELDS : PLANT_OUT_FIELDS;
}

/**
 * Reports whether a plant in this exposure hardens off. Only outdoors: hardening off acclimatises a
 * plant to sun, wind and night, none of which it meets under glass.
 */
export function hardensOffIn(exposure: Exposure): boolean {
  return exposure === 'outdoor';
}

export function reachesTheGround(crop: CropRecord, place: GrowingPlace): boolean {
  if (!keepsAnOutdoorSeason(place)) return true;
  return silencingField(crop, plantOutFields(hardensOffIn(place.exposure))) === null;
}
