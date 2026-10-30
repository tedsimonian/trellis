import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type Calendar,
  calendarOf,
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  type GardenSpace,
  type HarvestMethod,
  parseIsoDate,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

import {
  type AutumnEnd,
  endOfTheGrowingSeason,
  firstAutumnFrostNight,
  firstKillingFreezeNight,
  type SeasonWeather,
} from './frost-anchor.js';
import { endsAtTheAutumnFrost, hardFreezeToleranceOf } from './generate.js';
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

export function seasonEndedOn(
  climate: ClimateCell,
  calendar: Calendar,
  planting: Planting,
): CalendarDay {
  return (
    planting.ended_on ??
    formatIsoDate(endOfTheGrowingSeason(climate, calendar, seasonYearOf(planting)))
  );
}

function endedOn(crop: CropRecord, atTheEnd: Planting, end: AutumnEnd): Planting {
  return {
    ...atTheEnd,
    status: statusAtTheEndOfTheSeason(crop, atTheEnd),
    ended_on: end.night,
    ...(end.lastClearNight === null ? {} : { last_clear_night: end.lastClearNight }),
  };
}

interface Autumn {
  readonly season: SeasonWeather;
  readonly on: CalendarDay;
}

function plantingAfterTheFrost(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  when: Autumn,
): Planting {
  const end = firstAutumnFrostNight(when.season, calendarOf(space), seasonYearOf(planting));
  if (when.on <= end.night) return planting;
  const atTheFrost = advancedPlanting(crop, planting, end.night);
  if (!endsAtTheAutumnFrost(space, crop, atTheFrost)) return planting;
  return endedOn(crop, atTheFrost, end);
}

function startedBefore(planting: Planting, end: AutumnEnd | null): end is AutumnEnd {
  return end !== null && (planting.started_on ?? planting.stage_entered_on) <= end.night;
}

function freezeEnding(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  season: SeasonWeather,
): AutumnEnd | null {
  const tolerance = hardFreezeToleranceOf(space, crop, planting);
  if (tolerance === null) return null;
  const end = firstKillingFreezeNight(season, calendarOf(space), seasonYearOf(planting), tolerance);
  return startedBefore(planting, end) ? end : null;
}

function plantingAfterTheFreeze(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  when: Autumn,
): Planting {
  const end = freezeEnding(space, crop, advancedPlanting(crop, planting, when.on), when.season);
  if (end === null || when.on <= end.night) return planting;
  const atTheFreeze = advancedPlanting(crop, planting, end.night);
  return hardFreezeToleranceOf(space, crop, atTheFreeze) === null
    ? planting
    : endedOn(crop, atTheFreeze, end);
}

export function plantingAfterAutumn(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  season: SeasonWeather,
  on: CalendarDay,
): Planting {
  const frosted = plantingAfterTheFrost(space, crop, planting, { season, on });
  return frosted === planting
    ? plantingAfterTheFreeze(space, crop, planting, { season, on })
    : frosted;
}

function settledPlanting(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  planting: Planting,
  when: { readonly season: SeasonWeather; readonly on: CalendarDay },
): Planting {
  const crop = crops.get(planting.crop_slug);
  if (crop === undefined) return planting;
  const ended = plantingAfterAutumn(space, crop, planting, when.season, when.on);
  return ended === planting ? advancedPlanting(crop, planting, when.on) : ended;
}

export function settledSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  season: SeasonWeather,
  on: CalendarDay,
): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    settledPlanting(space, crops, planting, { season, on }),
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}
