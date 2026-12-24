import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  type ClimateCell,
  type ForecastDay,
  type ForecastDays,
  type FrostAnsweredDay,
  dateOfClimateDayInSeason,
  formatIsoDate,
  FROST_THRESHOLD_C,
  growingSeasonLength,
  type FrostRegime,
  frostWasAnswered,
  type GardenSpace,
  keepsAnOutdoorSeason,
  parseIsoDate,
  type Planting,
  seasonYearOfDay,
} from '@trellis/domain';

import { carriesOverBetweenSeasons } from '../finished.js';
import {
  aHardFreezeReaches,
  endOfTheGrowingSeason,
  type FreezeKilledTolerance,
  hardFreezeDate,
  killedByAHardFreeze,
  killedByALightFrost,
  killingLowC,
} from './frost-anchor.js';
import { frostToleranceAtStage, isUnderCover } from '../stage.js';

/**
 * Gives the day a frost stops being a late spring one and becomes the autumn's: midway through the
 * frost-free months.
 */
function autumnOpensOn(climate: ClimateCell, year: number): CalendarDay {
  const lastFrost = dateOfClimateDayInSeason(
    climate,
    year,
    climate.last_spring_frost.p50_day_of_year,
  );
  const seasonDays = growingSeasonLength(
    climate.last_spring_frost.p50_day_of_year,
    climate.first_autumn_frost.p50_day_of_year,
  );
  return formatIsoDate(addDays(lastFrost, Math.round(seasonDays / 2)));
}

export function isAnAutumnNight(climate: ClimateCell, night: CalendarDay): boolean {
  return night >= autumnOpensOn(climate, seasonYearOfDay(climate, parseIsoDate(night)));
}

function nightAfter(night: CalendarDay): CalendarDay {
  return formatIsoDate(addDays(parseIsoDate(night), 1));
}

function laterOf(one: CalendarDay, other: CalendarDay): CalendarDay {
  return one > other ? one : other;
}

export interface AutumnEnd {
  readonly night: CalendarDay;
  readonly lastClearNight: CalendarDay | null;
  readonly frostSeen: boolean;
}

export interface SeasonWeather {
  readonly climate: ClimateCell;
  readonly weather: ForecastDays;
  readonly forecastFrom: CalendarDay;
  readonly awaySince: CalendarDay | null;
}

export type KeptNights = Pick<ReadonlySet<CalendarDay>, 'has'>;

const NO_KEPT_NIGHTS: KeptNights = new Set();

export interface AutumnQuery {
  readonly season: SeasonWeather;
  readonly regime: FrostRegime;
  readonly year: number;
  readonly kept?: KeptNights;
}

interface Wait {
  readonly average: CalendarDay;
  readonly forecastFrom: CalendarDay;
  readonly awaySince: CalendarDay | null;
  readonly kills: (day: FrostAnsweredDay) => boolean;
}

function endsTheSeason(day: ForecastDay, wait: Wait): boolean {
  return frostWasAnswered(day) && wait.kills(day);
}

function lastNightHeard(forecastDay: ForecastDay | undefined, wait: Wait): CalendarDay | null {
  if (wait.awaySince === null) return null;
  return forecastDay === undefined ? wait.awaySince : laterOf(forecastDay.date, wait.awaySince);
}

function unheardPastTheAverage(
  forecastDay: ForecastDay | undefined,
  next: ForecastDay,
  wait: Wait,
): boolean {
  const heard = lastNightHeard(forecastDay, wait);
  return (
    heard !== null &&
    next.date > wait.average &&
    next.date <= wait.forecastFrom &&
    next.date > nightAfter(heard)
  );
}

function endsTheWait(forecastDays: readonly ForecastDay[], wait: Wait): number {
  return forecastDays.findIndex(
    (day, at) => endsTheSeason(day, wait) || unheardPastTheAverage(forecastDays[at - 1], day, wait),
  );
}

function lastClearBefore(
  forecastDays: readonly ForecastDay[],
  at: number,
  wait: Wait,
): CalendarDay | null {
  const clear = forecastDays
    .slice(0, at === -1 ? forecastDays.length : at)
    .filter(frostWasAnswered)
    .at(-1);
  return clear?.date ?? wait.awaySince;
}

interface Ending {
  readonly average: CalendarDay;
  readonly kills: (day: FrostAnsweredDay) => boolean;
}

function autumnEnd(season: SeasonWeather, year: number, ending: Ending): AutumnEnd {
  const forecastDays = [...season.weather.inDateOrder()].filter(
    (day) => day.date >= autumnOpensOn(season.climate, year),
  );
  const wait: Wait = {
    average: ending.average,
    forecastFrom: season.forecastFrom,
    awaySince: season.awaySince,
    kills: ending.kills,
  };
  const at = endsTheWait(forecastDays, wait);
  const stop = forecastDays[at];
  if (stop !== undefined && endsTheSeason(stop, wait))
    return { night: stop.date, lastClearNight: null, frostSeen: true };
  const lastClearNight = lastClearBefore(forecastDays, at, wait);
  if (lastClearNight === null)
    return { night: ending.average, lastClearNight: null, frostSeen: false };
  return {
    night: laterOf(nightAfter(lastClearNight), ending.average),
    lastClearNight,
    frostSeen: false,
  };
}

/**
 * Finds the night that ends a tender plant: the first night in the high frost band, or a night
 * before the current forecast whose last forecast low was at or below freezing. With no such night
 * it ends after the last answered night, and never before the average first frost. The `kept`
 * nights do not end it: those the gardener protected it through, and those before they said it was
 * still growing.
 */
export function firstAutumnFrostNight({
  season,
  regime,
  year,
  kept = NO_KEPT_NIGHTS,
}: AutumnQuery): AutumnEnd {
  return autumnEnd(season, year, {
    average: formatIsoDate(endOfTheGrowingSeason({ climate: season.climate, regime }, year)),
    kills: (day) =>
      !kept.has(day.date) &&
      (day.frost_band === 'high' ||
        (day.date < season.forecastFrom && day.temperature_min_c <= FROST_THRESHOLD_C)),
  });
}

/**
 * Finds the night that ends a frost-tolerant annual: the first night at or below its killing low.
 * With no such night it ends after the last answered night, and never before the hard freeze date.
 * The `kept` nights do not end it: those the gardener protected it through, and those before they
 * said it was still growing.
 *
 * @returns null where the place never reaches the killing low.
 */
export function firstKillingFreezeNight(
  { season, regime, year, kept = NO_KEPT_NIGHTS }: AutumnQuery,
  tolerance: FreezeKilledTolerance,
): AutumnEnd | null {
  if (!aHardFreezeReaches(season.climate, tolerance)) return null;
  const killingLow = killingLowC(tolerance);
  return autumnEnd(season, year, {
    average: formatIsoDate(hardFreezeDate({ climate: season.climate, regime }, year)),
    kills: (day) => !kept.has(day.date) && day.temperature_min_c <= killingLow,
  });
}

/**
 * Reports whether a planting meets the autumn frost. An unheated greenhouse sits close to outside
 * air by dawn, so it is no shelter from one.
 */
function facesTheAutumn(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (isUnderCover(crop, planting)) return false;
  return keepsAnOutdoorSeason(space);
}

/**
 * Reports whether an active annual is ended by the first autumn frost. Only a tender one is: a
 * half-hardy plant survives a light air frost.
 */
export function endsAtTheAutumnFrost(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
): boolean {
  if (planting.status !== 'active') return false;
  if (carriesOverBetweenSeasons(crop)) return false;
  if (!killedByALightFrost(frostToleranceAtStage(crop, planting))) return false;
  return facesTheAutumn(space, crop, planting);
}

function annualFacingTheAutumn(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (planting.status !== 'active') return false;
  return !carriesOverBetweenSeasons(crop) && facesTheAutumn(space, crop, planting);
}

export function hardFreezeToleranceOf(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
): FreezeKilledTolerance | null {
  const tolerance = frostToleranceAtStage(crop, planting);
  if (!killedByAHardFreeze(tolerance)) return null;
  return annualFacingTheAutumn(space, crop, planting) ? tolerance : null;
}
