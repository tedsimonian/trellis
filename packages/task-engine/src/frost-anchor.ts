import {
  addDays,
  type Calendar,
  calendarOf,
  type CalendarDay,
  type ClimateCell,
  type ForecastDay,
  type ForecastDays,
  type FrostAnsweredDay,
  formatIsoDate,
  type FrostBand,
  type FrostDateBand,
  type FrostTolerance,
  fromDayOfYear,
  FROST_THRESHOLD_C,
  frostWasAnswered,
  type GrowingPlace,
  MAX_DAY_OF_YEAR,
  parseIsoDate,
  UNHEATED_GREENHOUSE_EXTENSION_DAYS,
} from '@trellis/domain';

const DAYS_PER_WEEK = 7;

const TOLERANCES_NEEDING_SAFETY_MARGIN: readonly FrostTolerance[] = ['tender', 'very_tender'];

function extensionDays(calendar: Calendar): number {
  return calendar === 'unheated_greenhouse' ? UNHEATED_GREENHOUSE_EXTENSION_DAYS : 0;
}

function shifted(day: number, days: number): number {
  return Math.min(MAX_DAY_OF_YEAR, Math.max(1, day + days));
}

function springBand(climate: ClimateCell, calendar: Calendar): FrostDateBand {
  const band = climate.last_spring_frost;
  const days = -extensionDays(calendar);
  return {
    p10_day_of_year: shifted(band.p10_day_of_year, days),
    p50_day_of_year: shifted(band.p50_day_of_year, days),
    p90_day_of_year: shifted(band.p90_day_of_year, days),
  };
}

function autumnBand(climate: ClimateCell, calendar: Calendar): FrostDateBand {
  const band = climate.first_autumn_frost;
  const days = extensionDays(calendar);
  return {
    p10_day_of_year: shifted(band.p10_day_of_year, days),
    p50_day_of_year: shifted(band.p50_day_of_year, days),
    p90_day_of_year: shifted(band.p90_day_of_year, days),
  };
}

export function averageLastFrost(climate: ClimateCell, calendar: Calendar, year: number): Date {
  return fromDayOfYear(year, springBand(climate, calendar).p50_day_of_year);
}

export function growingSeasonDays(climate: ClimateCell, calendar: Calendar): number {
  return climate.growing_season_days + 2 * extensionDays(calendar);
}

function weeksAfterTheAverage(
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
  weeksFromLastFrost: number,
): Date {
  const offset = new Date(averageLastFrost(climate, calendar, year).getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeksFromLastFrost * DAYS_PER_WEEK));
  return offset;
}

// Published week offsets name no anchor: Colorado State's is the average last frost, Maryland's the end of the band.
export function dateFromLastFrost(
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): Date {
  const offset = weeksAfterTheAverage(climate, calendar, year, weeksFromLastFrost);
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return offset;
  const late = fromDayOfYear(year, springBand(climate, calendar).p90_day_of_year);
  return offset.getTime() >= late.getTime() ? offset : late;
}

export function dateOfFirstAutumnFrost(
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
  tolerance: FrostTolerance,
): Date {
  const band = autumnBand(climate, calendar);
  const dayOfYear = TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)
    ? band.p10_day_of_year
    : band.p50_day_of_year;
  return fromDayOfYear(year, dayOfYear);
}

export function endOfTheGrowingSeason(
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
): Date {
  return fromDayOfYear(year, autumnBand(climate, calendar).p50_day_of_year);
}

export function latestSeasonEnd(
  climate: ClimateCell,
  places: readonly GrowingPlace[],
  year: number,
): Date {
  const ends = [endOfTheGrowingSeason(climate, 'outdoor', year)];
  for (const place of places) ends.push(endOfTheGrowingSeason(climate, calendarOf(place), year));
  return new Date(Math.max(...ends.map((end) => end.getTime())));
}

export const PROTECTIVE_FROST_BANDS: readonly FrostBand[] = ['elevated', 'high'];

export function isFrostyNight(day: ForecastDay): day is FrostAnsweredDay {
  return frostWasAnswered(day) && PROTECTIVE_FROST_BANDS.includes(day.frost_band);
}

// Midway through the frost-free months a frost stops being a late spring one and becomes the autumn's.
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
}

function endsTheSeason(day: ForecastDay, forecastFrom: CalendarDay): boolean {
  if (!frostWasAnswered(day)) return false;
  return (
    day.frost_band === 'high' ||
    (day.date < forecastFrom && day.temperature_min_c <= FROST_THRESHOLD_C)
  );
}

function lastNightHeard(held: ForecastDay | undefined, wait: Wait): CalendarDay | null {
  if (wait.awaySince === null) return null;
  return held === undefined ? wait.awaySince : laterOf(held.date, wait.awaySince);
}

function unheardPastTheAverage(
  held: ForecastDay | undefined,
  next: ForecastDay,
  wait: Wait,
): boolean {
  const heard = lastNightHeard(held, wait);
  return (
    heard !== null &&
    next.date > wait.average &&
    next.date <= wait.forecastFrom &&
    next.date > nightAfter(heard)
  );
}

function endsTheWait(held: readonly ForecastDay[], wait: Wait): number {
  return held.findIndex(
    (day, at) =>
      endsTheSeason(day, wait.forecastFrom) || unheardPastTheAverage(held[at - 1], day, wait),
  );
}

function lastClearBefore(held: readonly ForecastDay[], at: number): ForecastDay | undefined {
  return held
    .slice(0, at === -1 ? held.length : at)
    .filter(frostWasAnswered)
    .at(-1);
}

// Decision 0046: which night ends a tender plant, and what stands in when the weather shows no frost.
export function firstAutumnFrostNight(
  season: SeasonWeather,
  calendar: Calendar,
  year: number,
): AutumnEnd {
  const opens = autumnOpensOn(season.climate, year);
  const held = [...season.weather.inDateOrder()].filter((day) => day.date >= opens);
  const average = formatIsoDate(endOfTheGrowingSeason(season.climate, calendar, year));
  const at = endsTheWait(held, {
    average,
    forecastFrom: season.forecastFrom,
    awaySince: season.awaySince,
  });
  const stop = held[at];
  if (stop !== undefined && endsTheSeason(stop, season.forecastFrom))
    return { night: stop.date, lastClearNight: null };
  const clear = lastClearBefore(held, at);
  if (clear === undefined) return { night: average, lastClearNight: null };
  return { night: laterOf(nightAfter(clear.date), average), lastClearNight: clear.date };
}

export function usedLateFrostAnchor(
  climate: ClimateCell,
  calendar: Calendar,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): boolean {
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return false;
  const offset = weeksAfterTheAverage(climate, calendar, year, weeksFromLastFrost);
  return (
    offset.getTime() < fromDayOfYear(year, springBand(climate, calendar).p90_day_of_year).getTime()
  );
}
