import {
  type ClimateCell,
  FIRST_DAY_OF_THE_YEAR,
  type FrostDateSpread,
  LAST_DAY_OF_A_COMMON_YEAR,
} from '@trellis/domain';

function everyPercentileIs(spread: FrostDateSpread, day: number): boolean {
  return (
    spread.p10_day_of_year === day &&
    spread.p50_day_of_year === day &&
    spread.p90_day_of_year === day
  );
}

/**
 * Reports whether thirty years of weather held no frost at a place. A derived cell writes that as a
 * last spring frost on the first day of the year and a first autumn frost on the last.
 *
 * @param cell - the stored cell, never one that has been through the frost date guard, which moves
 * both dates and hides the pattern
 */
export function isFrostFree(cell: ClimateCell): boolean {
  return (
    everyPercentileIs(cell.last_spring_frost, FIRST_DAY_OF_THE_YEAR) &&
    everyPercentileIs(cell.first_autumn_frost, LAST_DAY_OF_A_COMMON_YEAR)
  );
}
