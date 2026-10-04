import type { ClimateCell, FrostTolerance } from '@trellis/domain';
import { fromDayOfYear } from '@trellis/domain';

const DAYS_PER_WEEK = 7;

const TOLERANCES_NEEDING_SAFETY_MARGIN: readonly FrostTolerance[] = ['tender', 'very_tender'];

// Published week offsets name no anchor: Colorado State's is the average last frost, Maryland's the end of the band.
export function dateFromLastFrost(
  climate: ClimateCell,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): Date {
  const average = fromDayOfYear(year, climate.last_spring_frost.p50_day_of_year);
  const offset = new Date(average.getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeksFromLastFrost * DAYS_PER_WEEK));
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return offset;
  const late = fromDayOfYear(year, climate.last_spring_frost.p90_day_of_year);
  return offset.getTime() >= late.getTime() ? offset : late;
}

export function dateOfFirstAutumnFrost(
  climate: ClimateCell,
  year: number,
  tolerance: FrostTolerance,
): Date {
  const band = climate.first_autumn_frost;
  const dayOfYear = TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)
    ? band.p10_day_of_year
    : band.p50_day_of_year;
  return fromDayOfYear(year, dayOfYear);
}

export function firstFrostOfTheSeason(climate: ClimateCell, year: number): Date {
  return fromDayOfYear(year, climate.first_autumn_frost.p10_day_of_year);
}

export function endOfTheGrowingSeason(climate: ClimateCell, year: number): Date {
  return fromDayOfYear(year, climate.first_autumn_frost.p50_day_of_year);
}

export function usedLateFrostAnchor(
  climate: ClimateCell,
  year: number,
  weeksFromLastFrost: number,
  tolerance: FrostTolerance,
): boolean {
  if (!TOLERANCES_NEEDING_SAFETY_MARGIN.includes(tolerance)) return false;
  const average = fromDayOfYear(year, climate.last_spring_frost.p50_day_of_year);
  const offset = new Date(average.getTime());
  offset.setUTCDate(offset.getUTCDate() + Math.round(weeksFromLastFrost * DAYS_PER_WEEK));
  return (
    offset.getTime() < fromDayOfYear(year, climate.last_spring_frost.p90_day_of_year).getTime()
  );
}
