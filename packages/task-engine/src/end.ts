import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type FrostRegime,
  frostRegimeOf,
  type CalendarDay,
  type ClimateCell,
  formatIsoDate,
  type GardenSpace,
  parseIsoDate,
  type Planting,
  type PlantingStatus,
  seasonYearOfDay,
} from '@trellis/domain';

import {
  type AutumnEnd,
  type AutumnQuery,
  firstAutumnFrostNight,
  firstKillingFreezeNight,
  type SeasonWeather,
  endsAtTheAutumnFrost,
  hardFreezeToleranceOf,
} from './frost/autumn-end.js';
import { endOfTheGrowingSeason } from './frost/frost-anchor.js';
import { nightsKept } from './frost/frost-protection.js';
import { advancedPlanting, grownPlanting, harvestTakesTheWholePlant } from './stage.js';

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

export function seasonYearOf(climate: ClimateCell, planting: Planting): number {
  return seasonYearOfDay(climate, parseIsoDate(planting.started_on ?? planting.stage_entered_on));
}

export function seasonEndedOn(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  planting: Planting,
): CalendarDay {
  return (
    planting.ended_on ??
    formatIsoDate(
      endOfTheGrowingSeason({ climate, regime: frostRegime }, seasonYearOf(climate, planting)),
    )
  );
}

function endedOn(crop: CropRecord, atTheEnd: Planting, end: AutumnEnd): Planting {
  return {
    ...atTheEnd,
    status: statusAtTheEndOfTheSeason(crop, atTheEnd),
    ended_on: end.night,
    ...(end.frostSeen ? { ended_on_seen: true as const } : {}),
    ending_awaits_answer: true as const,
    ...(end.lastClearNight === null ? {} : { last_clear_night: end.lastClearNight }),
  };
}

/** Ends a planting on the evening whose night killed it, going by the low that was recorded. */
export function plantingEndedByTheCold(
  crop: CropRecord,
  planting: Planting,
  evening: CalendarDay,
): Planting {
  const atTheEnd = advancedPlanting(crop, planting, evening);
  return endedOn(crop, atTheEnd, { night: evening, lastClearNight: null, frostSeen: true });
}

interface Autumn {
  readonly season: SeasonWeather;
  readonly on: CalendarDay;
}

function autumnQueryFor(
  space: GardenSpace,
  planting: Planting,
  season: SeasonWeather,
): AutumnQuery {
  return {
    season,
    regime: frostRegimeOf(space),
    year: seasonYearOf(season.climate, planting),
    kept: nightsKept(planting),
  };
}

function plantingAfterTheFrost(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  when: Autumn,
): Planting {
  const end = firstAutumnFrostNight(autumnQueryFor(space, planting, when.season));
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
  const end = firstKillingFreezeNight(autumnQueryFor(space, planting, season), tolerance);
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

function plantingAfterAutumn(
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

function keptThroughUnseenEnding(planting: Planting, ended: Planting): boolean {
  return (
    planting.kept_growing_on !== undefined &&
    ended.ending_awaits_answer === true &&
    ended.ended_on !== undefined &&
    ended.ended_on < planting.kept_growing_on
  );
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
  if (ended === planting || keptThroughUnseenEnding(planting, ended)) {
    return grownPlanting(crop, planting, when.on);
  }
  return ended;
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
