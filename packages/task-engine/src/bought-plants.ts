import {
  frostRegimeOf,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  addDays,
  type ClimateCell,
  type Exposure,
  type GrowingPlace,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { statedRunDays } from './hardening.js';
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

export function canBeBoughtAsPlants(crop: CropRecord, exposure: Exposure): boolean {
  if (crop.sowing.transplant_weeks_relative_to_last_frost === undefined) return false;
  const fields = hardensOffIn(exposure) ? HARDENED_BOUGHT_PLANT_FIELDS : BOUGHT_PLANT_FIELDS;
  return hardeningIsStated(crop, exposure) && silencingField(crop, fields) === null;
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
    lastPlantingOutThatCrops({ climate, space: place }, crop, year) ??
    endOfTheGrowingSeason(climate, frostRegimeOf(place), year);
  const hardening = hardensOffIn(place.exposure) ? crop.sowing.hardening_off_days : undefined;
  return addDays(lastPlantingOut, hardening === undefined ? 0 : -statedRunDays(hardening));
}

export function boughtPlantsStillFit(query: BoughtPlantsQuery): boolean {
  if (!canBeBoughtAsPlants(query.crop, query.place.exposure)) return false;
  if (!keepsAnOutdoorSeason(query.place)) return true;
  return !lastDayHasPassed(lastDayToBuy(query), query.today);
}
