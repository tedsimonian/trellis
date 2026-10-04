import type {
  Calendar,
  ClimateCell,
  FrostDateBand,
  FrostTolerance,
  GrowingPlace,
} from '@trellis/domain';
import {
  calendarOf,
  fromDayOfYear,
  MAX_DAY_OF_YEAR,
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
