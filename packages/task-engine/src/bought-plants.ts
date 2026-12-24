import {
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  addDays,
  type ClimateCell,
  type Exposure,
  type GrowingPlace,
} from '@trellis/domain';
import { startsFromPlantingStock, type CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { endOfTheGrowingSeason, frostCalendarAt } from './frost/frost-anchor.js';
import { statedRunDays } from './hardening/hardening.js';
import { plantStockWindowFor } from './dates.js';
import { lastPlantingOutThatCrops } from './late-planting.js';
import { hardensOffIn } from './planting-out.js';

const BOUGHT_PLANT_FIELDS: readonly string[] = ['sowing.propagation_methods'];

const HARDENED_BOUGHT_PLANT_FIELDS: readonly string[] = [
  ...BOUGHT_PLANT_FIELDS,
  'sowing.hardening_off_days',
];

function hardeningIsStated(crop: CropRecord, exposure: Exposure): boolean {
  return !hardensOffIn(exposure) || crop.sowing.hardening_off_days !== undefined;
}

const STOCK_PLANT_FIELDS: readonly string[] = [
  'sowing.propagation_methods',
  'sowing.planting_piece',
  'sowing.plant_depth_mm',
  'sowing.spacing_in_row_cm',
];

function stockFields(crop: CropRecord): readonly string[] {
  return crop.sowing.plant_weeks_relative_to_first_frost === undefined
    ? [...STOCK_PLANT_FIELDS, 'sowing.plant_weeks_relative_to_last_frost']
    : [...STOCK_PLANT_FIELDS, 'sowing.plant_weeks_relative_to_first_frost'];
}

function plantingWindowIsStated(crop: CropRecord): boolean {
  if (crop.sowing.plant_weeks_relative_to_last_frost !== undefined) return true;
  return crop.sowing.plant_weeks_relative_to_first_frost !== undefined;
}

function depthAndPieceAreStated(crop: CropRecord): boolean {
  if (crop.sowing.plant_depth_mm === undefined) return false;
  return crop.sowing.planting_piece !== undefined;
}

function stockPlantingFieldsAreStated(crop: CropRecord): boolean {
  if (!plantingWindowIsStated(crop)) return false;
  if (!depthAndPieceAreStated(crop)) return false;
  return crop.sowing.spacing_in_row_cm !== undefined;
}

function canBePlantedAsStock(crop: CropRecord): boolean {
  if (!startsFromPlantingStock(crop)) return false;
  if (!stockPlantingFieldsAreStated(crop)) return false;
  return silencingField(crop, stockFields(crop)) === null;
}

function boughtYoungPlantFits(crop: CropRecord, exposure: Exposure): boolean {
  if (crop.sowing.transplant_weeks_relative_to_last_frost === undefined) return false;
  const fields = hardensOffIn(exposure) ? HARDENED_BOUGHT_PLANT_FIELDS : BOUGHT_PLANT_FIELDS;
  return hardeningIsStated(crop, exposure) && silencingField(crop, fields) === null;
}

export function canBeBoughtAsPlants(crop: CropRecord, exposure: Exposure): boolean {
  if (canBePlantedAsStock(crop)) return true;
  return boughtYoungPlantFits(crop, exposure);
}

export interface BoughtPlantsQuery {
  readonly crop: CropRecord;
  readonly climate: ClimateCell;
  readonly place: GrowingPlace;
  readonly today: Date;
}

function lastDayToBuy(query: BoughtPlantsQuery): Date {
  const { crop, climate, place, today } = query;
  const year = today.getUTCFullYear();
  const lastPlantingOut =
    lastPlantingOutThatCrops(query, year) ??
    endOfTheGrowingSeason(frostCalendarAt(climate, place), year);
  const hardening = hardensOffIn(place.exposure) ? crop.sowing.hardening_off_days : undefined;
  return addDays(lastPlantingOut, hardening === undefined ? 0 : -statedRunDays(hardening));
}

export function boughtPlantsStillFit(query: BoughtPlantsQuery): boolean {
  if (!canBeBoughtAsPlants(query.crop, query.place.exposure)) return false;
  if (!keepsAnOutdoorSeason(query.place)) return true;
  if (startsFromPlantingStock(query.crop)) {
    const window = plantStockWindowFor(
      { crop: query.crop, climate: query.climate, place: query.place },
      query.today,
    );
    return window !== null;
  }
  return !lastDayHasPassed(lastDayToBuy(query), query.today);
}
