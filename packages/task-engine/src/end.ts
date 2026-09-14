import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  type FrostTolerance,
  type GardenSpace,
  type HarvestMethod,
  parseIsoDate,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

import { carriesOverBetweenSeasons } from './finished.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { frostToleranceAtStage, isUnderCover } from './generate.js';
import { greenhouseProfileOf } from './greenhouse.js';
import { advancedPlanting } from './stage.js';

const HARVEST_TAKES_THE_WHOLE_PLANT: Readonly<Record<HarvestMethod, boolean>> = {
  single_cut: true,
  lift_whole: true,
  dig: true,
  cut_and_come_again: false,
  successive_pick: false,
};

export function harvestTakesTheWholePlant(crop: CropRecord): boolean {
  return HARVEST_TAKES_THE_WHOLE_PLANT[crop.harvest.harvest_method];
}

export type HarvestAnswer = 'the_usual' | 'that_was_the_last_of_it';

export function plantingAfterHarvest(
  crop: CropRecord,
  planting: Planting,
  answer: HarvestAnswer,
): Planting {
  if (planting.status !== 'active') return planting;
  if (answer === 'the_usual' && !harvestTakesTheWholePlant(crop)) return planting;
  return { ...planting, status: 'harvested' };
}

// half_hardy is left out because a plant that survives a light air frost is not over.
export const KILLED_BY_THE_FIRST_AUTUMN_FROST: readonly FrostTolerance[] = [
  'tender',
  'very_tender',
];

// An unheated greenhouse sits close to outside air by dawn, so it is no shelter from a frost.
function facesTheAutumn(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (isUnderCover(crop, planting)) return false;
  return space.exposure === 'outdoor' || greenhouseProfileOf(space)?.heating === 'none';
}

function isStandingTender(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (planting.status !== 'active') return false;
  if (carriesOverBetweenSeasons(crop)) return false;
  if (!KILLED_BY_THE_FIRST_AUTUMN_FROST.includes(frostToleranceAtStage(crop, planting)))
    return false;
  return facesTheAutumn(space, crop, planting);
}

function reachedItsHarvest(crop: CropRecord, planting: Planting): boolean {
  const standing = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  const picking = crop.stages.findIndex((stage) => stage.actions.includes('harvest'));
  return standing >= 0 && picking >= 0 && standing >= picking;
}

function statusAtTheEndOfTheSeason(crop: CropRecord, planting: Planting): PlantingStatus {
  return reachedItsHarvest(crop, planting) ? 'harvested' : 'failed';
}

export function seasonYearOf(planting: Planting): number {
  return parseIsoDate(planting.started_on ?? planting.stage_entered_on).getUTCFullYear();
}

export function plantingAfterAutumn(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  climate: ClimateCell,
  on: CalendarDay,
): Planting {
  const frostDay = formatIsoDate(endOfTheGrowingSeason(climate, seasonYearOf(planting)));
  if (on < frostDay) return planting;
  const atTheFrost = advancedPlanting(crop, planting, frostDay);
  if (!isStandingTender(space, crop, atTheFrost)) return planting;
  return { ...atTheFrost, status: statusAtTheEndOfTheSeason(crop, atTheFrost) };
}

function settledPlanting(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  planting: Planting,
  when: { readonly climate: ClimateCell; readonly on: CalendarDay },
): Planting {
  const crop = crops.get(planting.crop_slug);
  if (crop === undefined) return planting;
  const ended = plantingAfterAutumn(space, crop, planting, when.climate, when.on);
  return ended === planting ? advancedPlanting(crop, planting, when.on) : ended;
}

export function settledSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  climate: ClimateCell,
  on: CalendarDay,
): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    settledPlanting(space, crops, planting, { climate, on }),
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}
