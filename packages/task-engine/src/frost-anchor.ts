import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type FrostRegime,
  frostRegimeOf,
  type CalendarDay,
  type ClimateCell,
  type ForecastDay,
  type ForecastDays,
  type FrostAnsweredDay,
  formatIsoDate,
  type FrostLikelihood,
  type FrostDateSpread,
  type FrostTolerance,
  fromDayOfYear,
  FROST_THRESHOLD_C,
  frostWasAnswered,
  type GardenSpace,
  type GrowingPlace,
  keepsAnOutdoorSeason,
  MAX_DAY_OF_YEAR,
  parseIsoDate,
  type Planting,
  type Urgency,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import { carriesOverBetweenSeasons } from './finished.js';
import { frostToleranceAtStage, isUnderCover } from './stage.js';

export type FreezeKilledTolerance = Extract<FrostTolerance, 'half_hardy' | 'hardy' | 'very_hardy'>;

const KILLING_LOW_C: Readonly<Record<FreezeKilledTolerance, number>> = {
  half_hardy: -2,
  hardy: -4,
  very_hardy: -8,
};

/**
 * Gives the forecast low at or below which an annual of this hardiness is ended. The figures sit
 * near the published extension ranges for each group, and are a plan rather than a measurement.
 */
export function killingLowC(tolerance: FreezeKilledTolerance): number {
  return KILLING_LOW_C[tolerance];
}

const DAYS_FROM_FIRST_FROST_TO_HARD_FREEZE = 21;

export const UNHEATED_GREENHOUSE_EXTENSION_DAYS = 14;

const TOLERANCES_NEEDING_SAFETY_MARGIN: readonly FrostTolerance[] = ['tender', 'very_tender'];

/**
 * Gives how far a frost regime moves the frost dates at each end of the season. Unheated glass moves
 * the spring band earlier and the autumn band later; the stored cell itself is never changed.
 */
function extensionDays(frostRegime: FrostRegime): number {
  return frostRegime === 'unheated_greenhouse' ? UNHEATED_GREENHOUSE_EXTENSION_DAYS : 0;
}

function shifted(day: number, days: number): number {
  return Math.min(MAX_DAY_OF_YEAR, Math.max(1, day + days));
}

function springFrostSpread(climate: ClimateCell, frostRegime: FrostRegime): FrostDateSpread {
  const band = climate.last_spring_frost;
  const days = -extensionDays(frostRegime);
  return {
    p10_day_of_year: shifted(band.p10_day_of_year, days),
    p50_day_of_year: shifted(band.p50_day_of_year, days),
    p90_day_of_year: shifted(band.p90_day_of_year, days),
  };
}

function autumnFrostSpread(climate: ClimateCell, frostRegime: FrostRegime): FrostDateSpread {
  const band = climate.first_autumn_frost;
  const days = extensionDays(frostRegime);
  return {
    p10_day_of_year: shifted(band.p10_day_of_year, days),
    p50_day_of_year: shifted(band.p50_day_of_year, days),
    p90_day_of_year: shifted(band.p90_day_of_year, days),
  };
}

export function averageLastFrost(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
): Date {
  return fromDayOfYear(year, springFrostSpread(climate, frostRegime).p50_day_of_year);
}

export function growingSeasonDays(climate: ClimateCell, frostRegime: FrostRegime): number {
  return climate.growing_season_days + 2 * extensionDays(frostRegime);
}

function weeksAfterTheAverage(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  weeksFromLastFrost: number,
): Date {
  const offset = new Date(averageLastFrost(climate, frostRegime, year).getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeksFromLastFrost * DAYS_PER_WEEK));
  return offset;
}

/**
 * Dates a crop's offset in weeks from the last frost. Published offsets name no anchor, Colorado
 * State counting from the average last frost and Maryland from the end of the band, so a tender
 * crop's date is never before the end of the band.
 */
export function dateFromLastFrost(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): Date {
  const offset = weeksAfterTheAverage(climate, frostRegime, year, weeksFromLastFrost);
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return offset;
  const late = fromDayOfYear(year, springFrostSpread(climate, frostRegime).p90_day_of_year);
  return offset.getTime() >= late.getTime() ? offset : late;
}

/**
 * Gives the day an unheated greenhouse's nights are warm enough for a tender plant: the median day
 * after the last night under `TENDER_PLANT_OUT_MIN_NIGHT_C` before midsummer.
 *
 * @returns null outside an unheated greenhouse, for a hardier plant, or where the cell holds no
 * such day because that median is midsummer.
 */
function dateNightsAreWarm(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  tolerance: FrostTolerance,
): Date | null {
  const day = climate.warm_nights_day_of_year;
  const holdsTenderPlants =
    frostRegime === 'unheated_greenhouse' && TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance);
  return holdsTenderPlants && day !== null ? fromDayOfYear(year, day) : null;
}

/**
 * Gives a plant's plant-out day. An unheated greenhouse holds a tender plant until its nights are
 * warm, so that day is its plant-out day when it comes after the frost one.
 */
export function dateTenderPlantsGoIntoGlass(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  frostDate: Date,
  tolerance: FrostTolerance,
): Date {
  const warm = dateNightsAreWarm(climate, frostRegime, year, tolerance);
  return warm !== null && warm.getTime() > frostDate.getTime() ? warm : frostDate;
}

export function dateOfFirstAutumnFrost(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  tolerance: FrostTolerance,
): Date {
  const band = autumnFrostSpread(climate, frostRegime);
  const dayOfYear = TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)
    ? band.p10_day_of_year
    : band.p50_day_of_year;
  return fromDayOfYear(year, dayOfYear);
}

/**
 * Dates the frost that ends an annual of this tolerance.
 *
 * @returns null for a frost-hardy crop in a place that never reaches its killing low, where nothing
 * ends it.
 */
export function frostThatEndsTheCrop(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  tolerance: FrostTolerance,
): Date | null {
  if (!killedByAHardFreeze(tolerance))
    return dateOfFirstAutumnFrost(climate, frostRegime, year, tolerance);
  if (!aHardFreezeReaches(climate, tolerance)) return null;
  return hardFreezeDate(climate, frostRegime, year);
}

/**
 * Dates the hard freeze that ends a frost-hardy annual when no weather shows its freeze: a fixed
 * lag after the average first frost.
 */
function hardFreezeDate(climate: ClimateCell, frostRegime: FrostRegime, year: number): Date {
  return addDays(
    endOfTheGrowingSeason(climate, frostRegime, year),
    DAYS_FROM_FIRST_FROST_TO_HARD_FREEZE,
  );
}

export function endOfTheGrowingSeason(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
): Date {
  return fromDayOfYear(year, autumnFrostSpread(climate, frostRegime).p50_day_of_year);
}

export function latestSeasonEnd(
  climate: ClimateCell,
  places: readonly GrowingPlace[],
  year: number,
): Date {
  const ends = [endOfTheGrowingSeason(climate, 'outdoor', year)];
  for (const place of places) ends.push(endOfTheGrowingSeason(climate, frostRegimeOf(place), year));
  return new Date(Math.max(...ends.map((end) => end.getTime())));
}

export const PROTECTIVE_FROST_LIKELIHOODS: readonly FrostLikelihood[] = ['elevated', 'high'];

export function isFrostyNight(day: ForecastDay): day is FrostAnsweredDay {
  return frostWasAnswered(day) && PROTECTIVE_FROST_LIKELIHOODS.includes(day.frost_band);
}

/**
 * Gives the day a frost stops being a late spring one and becomes the autumn's: midway through the
 * frost-free months.
 */
function autumnOpensOn(climate: ClimateCell, year: number): CalendarDay {
  const midway = Math.round(
    (climate.last_spring_frost.p50_day_of_year + climate.first_autumn_frost.p50_day_of_year) / 2,
  );
  return formatIsoDate(fromDayOfYear(year, midway));
}

export function isAnAutumnNight(climate: ClimateCell, night: CalendarDay): boolean {
  return night >= autumnOpensOn(climate, parseIsoDate(night).getUTCFullYear());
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
}

export interface SeasonWeather {
  readonly climate: ClimateCell;
  readonly weather: ForecastDays;
  readonly forecastFrom: CalendarDay;
  readonly awaySince: CalendarDay | null;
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
    return { night: stop.date, lastClearNight: null };
  const lastClearNight = lastClearBefore(forecastDays, at, wait);
  if (lastClearNight === null) return { night: ending.average, lastClearNight: null };
  return { night: laterOf(nightAfter(lastClearNight), ending.average), lastClearNight };
}

export type KeptNights = Pick<ReadonlySet<CalendarDay>, 'has'>;

const NO_KEPT_NIGHTS: KeptNights = new Set();

/**
 * Finds the night that ends a tender plant: the first night in the high frost band, or a night
 * before the current forecast whose last forecast low was at or below freezing. With no such night
 * it ends after the last answered night, and never before the average first frost.
 *
 * @param kept - Nights that do not end the plant: those the gardener protected it through, and
 * those before they said it was still growing.
 */
export function firstAutumnFrostNight(
  season: SeasonWeather,
  frostRegime: FrostRegime,
  year: number,
  kept: KeptNights = NO_KEPT_NIGHTS,
): AutumnEnd {
  return autumnEnd(season, year, {
    average: formatIsoDate(endOfTheGrowingSeason(season.climate, frostRegime, year)),
    kills: (day) =>
      !kept.has(day.date) &&
      (day.frost_band === 'high' ||
        (day.date < season.forecastFrom && day.temperature_min_c <= FROST_THRESHOLD_C)),
  });
}

export function aHardFreezeReaches(
  climate: ClimateCell,
  tolerance: FreezeKilledTolerance,
): boolean {
  return climate.mean_annual_extreme_min_c <= KILLING_LOW_C[tolerance];
}

/**
 * Finds the night that ends a frost-tolerant annual: the first night at or below its killing low.
 * With no such night it ends after the last answered night, and never before the hard freeze date.
 *
 * @param kept - Nights that do not end the plant: those the gardener protected it through, and
 * those before they said it was still growing.
 * @returns null where the place never reaches the killing low.
 */
export function firstKillingFreezeNight(
  season: SeasonWeather,
  frostRegime: FrostRegime,
  year: number,
  tolerance: FreezeKilledTolerance,
  kept: KeptNights = NO_KEPT_NIGHTS,
): AutumnEnd | null {
  if (!aHardFreezeReaches(season.climate, tolerance)) return null;
  const killingLow = KILLING_LOW_C[tolerance];
  return autumnEnd(season, year, {
    average: formatIsoDate(hardFreezeDate(season.climate, frostRegime, year)),
    kills: (day) => !kept.has(day.date) && day.temperature_min_c <= killingLow,
  });
}

export function usedLateFrostAnchor(
  climate: ClimateCell,
  frostRegime: FrostRegime,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): boolean {
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return false;
  const offset = weeksAfterTheAverage(climate, frostRegime, year, weeksFromLastFrost);
  return (
    offset.getTime() <
    fromDayOfYear(year, springFrostSpread(climate, frostRegime).p90_day_of_year).getTime()
  );
}

const KILLED_BY_THE_FIRST_AUTUMN_FROST: readonly FrostTolerance[] = ['tender', 'very_tender'];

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
  if (!KILLED_BY_THE_FIRST_AUTUMN_FROST.includes(frostToleranceAtStage(crop, planting)))
    return false;
  return facesTheAutumn(space, crop, planting);
}

const KILLED_BY_A_HARD_FREEZE: readonly FrostTolerance[] = ['half_hardy', 'hardy', 'very_hardy'];

export function killedByAHardFreeze(tolerance: FrostTolerance): tolerance is FreezeKilledTolerance {
  return KILLED_BY_A_HARD_FREEZE.includes(tolerance);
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

export const FROST_URGENCY_BY_LIKELIHOOD: Readonly<Record<'elevated' | 'high', Urgency>> = {
  high: 5,
  elevated: 4,
};

export function frostUrgencyForLikelihood(likelihood: FrostLikelihood): Urgency | null {
  return likelihood === 'high' || likelihood === 'elevated'
    ? FROST_URGENCY_BY_LIKELIHOOD[likelihood]
    : null;
}
