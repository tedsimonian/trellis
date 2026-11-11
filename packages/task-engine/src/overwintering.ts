import { hardinessZoneNumber, type ClimateCell } from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { carriesOverBetweenSeasons } from './finished.js';
import { aHardFreezeReaches, killedByAHardFreeze } from './frost-anchor.js';
import { LATE_SOW_FIELDS_BY_DATING } from './sowing-confidence.js';

function itsCardCanBeBuilt(crop: CropRecord): boolean {
  return silencingField(crop, LATE_SOW_FIELDS_BY_DATING.overwinters) === null;
}

function zoneAllowsAutumnSowing(crop: CropRecord, climate: ClimateCell): boolean {
  const from = crop.sowing.autumn_sowing_overwinters_from_zone;
  if (from === undefined) return true;
  const zone = hardinessZoneNumber(climate.hardiness_zone);
  return zone === null || zone >= from;
}

function survivesTheUsualWinterLow(crop: CropRecord, climate: ClimateCell): boolean {
  const tolerance = crop.suitability.frost_tolerance;
  if (!killedByAHardFreeze(tolerance)) return false;
  return carriesOverBetweenSeasons(crop) || !aHardFreezeReaches(climate, tolerance);
}

export function overwintersIn(crop: CropRecord, climate: ClimateCell): boolean {
  return (
    itsCardCanBeBuilt(crop) &&
    zoneAllowsAutumnSowing(crop, climate) &&
    survivesTheUsualWinterLow(crop, climate)
  );
}
