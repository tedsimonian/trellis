import { hardinessZoneNumber, type ClimateCell, type FrostTolerance } from '@trellis/domain';
import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';

const EMERGENCE_KEY = 'germination_days';

// A half hardy plant is checked by a light air frost: Cornell has the seedlings covered below 25 F, which is 3.9 C. decisions/0089
const COLDEST_WINTER_LOW_C_SURVIVED: Readonly<Record<FrostTolerance, number>> = {
  very_hardy: Number.NEGATIVE_INFINITY,
  hardy: Number.NEGATIVE_INFINITY,
  half_hardy: -3.9,
  tender: Number.POSITIVE_INFINITY,
  very_tender: Number.POSITIVE_INFINITY,
};

function emergenceIsDependable(crop: CropRecord): boolean {
  return fieldConfidence(crop.sowing, EMERGENCE_KEY) !== 'low';
}

function zoneAllowsAutumnSowing(crop: CropRecord, climate: ClimateCell): boolean {
  const from = crop.sowing.autumn_sowing_overwinters_from_zone;
  if (from === undefined) return true;
  const zone = hardinessZoneNumber(climate.hardiness_zone);
  return zone === null || zone >= from;
}

function survivesTheUsualWinterLow(crop: CropRecord, climate: ClimateCell): boolean {
  const coldest = COLDEST_WINTER_LOW_C_SURVIVED[crop.suitability.frost_tolerance];
  return climate.mean_annual_extreme_min_c >= coldest;
}

export function overwintersIn(crop: CropRecord, climate: ClimateCell): boolean {
  return (
    emergenceIsDependable(crop) &&
    zoneAllowsAutumnSowing(crop, climate) &&
    survivesTheUsualWinterLow(crop, climate)
  );
}
