import {
  addDays,
  type FrostRegime,
  frostRegimeOf,
  type ClimateCell,
  type ForecastDay,
  type FrostAnsweredDay,
  type NightAhead,
  type FrostLikelihood,
  type FrostDateSpread,
  type FrostTolerance,
  dateOfClimateDayInSeason,
  frostWasAnswered,
  type GrowingPlace,
  MAX_DAY_OF_YEAR,
  type Urgency,
  DAYS_PER_WEEK,
} from '@trellis/domain';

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

const KILLED_BY_A_LIGHT_FROST: readonly FrostTolerance[] = ['tender', 'very_tender'];

export function killedByALightFrost(tolerance: FrostTolerance): boolean {
  return KILLED_BY_A_LIGHT_FROST.includes(tolerance);
}

export interface FrostCalendar {
  readonly climate: ClimateCell;
  readonly regime: FrostRegime;
}

export function frostCalendarAt(climate: ClimateCell, place: GrowingPlace): FrostCalendar {
  return { climate, regime: frostRegimeOf(place) };
}

/**
 * Gives how far a frost regime moves the frost dates at each end of the season. Unheated glass moves
 * the spring band earlier and the autumn band later; the stored cell itself is never changed.
 */
function extensionDays(regime: FrostRegime): number {
  return regime === 'unheated_greenhouse' ? UNHEATED_GREENHOUSE_EXTENSION_DAYS : 0;
}

function shiftedDayOfYear(dayOfYear: number, days: number): number {
  return Math.min(MAX_DAY_OF_YEAR, Math.max(1, dayOfYear + days));
}

function shiftedSpread(spread: FrostDateSpread, days: number): FrostDateSpread {
  return {
    p10_day_of_year: shiftedDayOfYear(spread.p10_day_of_year, days),
    p50_day_of_year: shiftedDayOfYear(spread.p50_day_of_year, days),
    p90_day_of_year: shiftedDayOfYear(spread.p90_day_of_year, days),
  };
}

function springFrostSpread({ climate, regime }: FrostCalendar): FrostDateSpread {
  return shiftedSpread(climate.last_spring_frost, -extensionDays(regime));
}

function autumnFrostSpread({ climate, regime }: FrostCalendar): FrostDateSpread {
  return shiftedSpread(climate.first_autumn_frost, extensionDays(regime));
}

export function averageLastFrost(calendar: FrostCalendar, year: number): Date {
  return dateOfClimateDayInSeason(
    calendar.climate,
    year,
    springFrostSpread(calendar).p50_day_of_year,
  );
}

function lateLastFrost(calendar: FrostCalendar, year: number): Date {
  return dateOfClimateDayInSeason(
    calendar.climate,
    year,
    springFrostSpread(calendar).p90_day_of_year,
  );
}

export function growingSeasonDays({ climate, regime }: FrostCalendar): number {
  return climate.growing_season_days + 2 * extensionDays(regime);
}

function weeksAfterTheAverage(calendar: FrostCalendar, year: number, weeks: number): Date {
  const offset = new Date(averageLastFrost(calendar, year).getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeks * DAYS_PER_WEEK));
  return offset;
}

export interface LastFrostOffset {
  readonly weeks: number;
  readonly tolerance: FrostTolerance;
}

/**
 * Dates a crop's offset in weeks from the last frost. Published offsets name no anchor, Colorado
 * State counting from the average last frost and Maryland from the end of the band, so a tender
 * crop's date is never before the end of the band.
 */
export function dateFromLastFrost(
  calendar: FrostCalendar,
  year: number,
  offset: LastFrostOffset,
): Date {
  const fromTheAverage = weeksAfterTheAverage(calendar, year, offset.weeks);
  if (!killedByALightFrost(offset.tolerance)) return fromTheAverage;
  const late = lateLastFrost(calendar, year);
  return fromTheAverage.getTime() >= late.getTime() ? fromTheAverage : late;
}

/**
 * Gives the day an unheated greenhouse's nights are warm enough for a tender plant: the median day
 * after the last night under `TENDER_PLANT_OUT_MIN_NIGHT_C` before midsummer.
 *
 * @returns null outside an unheated greenhouse, for a hardier plant, or where the cell holds no
 * such day because that median is midsummer.
 */
function dateNightsAreWarm(
  { climate, regime }: FrostCalendar,
  year: number,
  tolerance: FrostTolerance,
): Date | null {
  const day = climate.warm_nights_day_of_year;
  const holdsTenderPlants = regime === 'unheated_greenhouse' && killedByALightFrost(tolerance);
  return holdsTenderPlants && day !== null ? dateOfClimateDayInSeason(climate, year, day) : null;
}

/**
 * Gives a plant's plant-out day from its offset after the last frost. An unheated greenhouse holds
 * a tender plant until its nights are warm, so that day is its plant-out day when it comes after
 * the frost one.
 */
export function dateTenderPlantsGoIntoGlass(
  calendar: FrostCalendar,
  year: number,
  offset: LastFrostOffset,
): Date {
  const frostDate = dateFromLastFrost(calendar, year, offset);
  const warm = dateNightsAreWarm(calendar, year, offset.tolerance);
  return warm !== null && warm.getTime() > frostDate.getTime() ? warm : frostDate;
}

/**
 * Dates the first autumn frost a plant of this tolerance has to beat. A tender plant takes the
 * early end of the band as a safety margin; a hardier one takes the average.
 */
export function dateOfFirstAutumnFrost(
  calendar: FrostCalendar,
  year: number,
  tolerance: FrostTolerance,
): Date {
  const band = autumnFrostSpread(calendar);
  const dayOfYear = killedByALightFrost(tolerance) ? band.p10_day_of_year : band.p50_day_of_year;
  return dateOfClimateDayInSeason(calendar.climate, year, dayOfYear);
}

/**
 * Dates the frost that ends an annual of this tolerance.
 *
 * @returns null for a frost-hardy crop in a place that never reaches its killing low, where nothing
 * ends it.
 */
export function frostThatEndsTheCrop(
  calendar: FrostCalendar,
  year: number,
  tolerance: FrostTolerance,
): Date | null {
  if (!killedByAHardFreeze(tolerance)) return dateOfFirstAutumnFrost(calendar, year, tolerance);
  if (!aHardFreezeReaches(calendar.climate, tolerance)) return null;
  return hardFreezeDate(calendar, year);
}

/**
 * Dates the hard freeze that ends a frost-hardy annual when no weather shows its freeze: a fixed
 * lag after the average first frost.
 */
export function hardFreezeDate(calendar: FrostCalendar, year: number): Date {
  return addDays(endOfTheGrowingSeason(calendar, year), DAYS_FROM_FIRST_FROST_TO_HARD_FREEZE);
}

export function endOfTheGrowingSeason(calendar: FrostCalendar, year: number): Date {
  return dateOfClimateDayInSeason(
    calendar.climate,
    year,
    autumnFrostSpread(calendar).p50_day_of_year,
  );
}

export function latestSeasonEnd(
  climate: ClimateCell,
  places: readonly GrowingPlace[],
  year: number,
): Date {
  const ends = [endOfTheGrowingSeason({ climate, regime: 'outdoor' }, year)];
  for (const place of places)
    ends.push(endOfTheGrowingSeason(frostCalendarAt(climate, place), year));
  return new Date(Math.max(...ends.map((end) => end.getTime())));
}

export const PROTECTIVE_FROST_LIKELIHOODS: readonly FrostLikelihood[] = ['elevated', 'high'];

/** Reports whether a day's own low, midnight to midnight, is likely to be a frost. */
export function isFrostyNight(day: ForecastDay): day is FrostAnsweredDay {
  return frostWasAnswered(day) && PROTECTIVE_FROST_LIKELIHOODS.includes(day.frost_band);
}

/**
 * Gives the night that begins on a day's evening when it is likely to bring a frost.
 *
 * @returns null when the night is clear or the forecast did not settle it
 */
export function frostyNightAhead(day: ForecastDay): NightAhead | null {
  const { night_ahead: night } = day;
  if (night === undefined) return null;
  return PROTECTIVE_FROST_LIKELIHOODS.includes(night.frost_band) ? night : null;
}

export function aHardFreezeReaches(
  climate: ClimateCell,
  tolerance: FreezeKilledTolerance,
): boolean {
  return climate.mean_annual_extreme_min_c <= KILLING_LOW_C[tolerance];
}

export function usedLateFrostAnchor(
  calendar: FrostCalendar,
  year: number,
  offset: LastFrostOffset,
): boolean {
  if (!killedByALightFrost(offset.tolerance)) return false;
  const fromTheAverage = weeksAfterTheAverage(calendar, year, offset.weeks);
  return fromTheAverage.getTime() < lateLastFrost(calendar, year).getTime();
}

const KILLED_BY_A_HARD_FREEZE: readonly FrostTolerance[] = ['half_hardy', 'hardy', 'very_hardy'];

export function killedByAHardFreeze(tolerance: FrostTolerance): tolerance is FreezeKilledTolerance {
  return KILLED_BY_A_HARD_FREEZE.includes(tolerance);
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
