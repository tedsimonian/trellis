import {
  CLIMATE_NORMAL_PERIOD_YEARS,
  SOIL_TEMPERATURE_GATE_C,
  formatMeasurement,
  type ClimateCell,
  type UnitPreferences,
} from '@trellis/domain';

import { dateOfDayOfYear, dayAndMonth } from '../day/calendar';
import type { Season } from '../day/season';
import {
  COLDEST_NIGHT,
  EARLIER_THAN_THAT,
  FIRST_FROST,
  GROWING_SEASON,
  LAST_FROST,
  LATER_THAN_THAT,
  ZONE_FROM,
  recordSourceText,
  seasonDaysFigure,
  soilWarmEnoughLine,
  zoneLine,
} from './copy';

/**
 * What the place screen states, read off the climate cell and nothing else.
 *
 * The same seam `day/detail.ts` is for one job: the screen takes this and draws
 * it, and every decision about what a gardener is told lives here where it can
 * be tested without a phone. Nothing in this file reads a clock; the day the
 * frost bands are placed back into is handed in, which is the rule
 * `taskWindowState` holds for the same reason.
 *
 * **Every figure is a field of the cell.** Nothing is averaged, nothing is
 * rounded on the way through, and nothing is stated that the cell does not
 * carry. A percentile that cannot be placed into this year's calendar is left
 * out rather than guessed at, which is why each row is built from a date that
 * was resolved rather than from a day number that might not resolve.
 */

/** One line of the table: the question a gardener asks, and the answer. */
export interface PlaceFigure {
  /** What is being stated, in the words a gardener would ask it in. */
  readonly question: string;
  /** The answer, as a date or as a number with a unit. */
  readonly figure: string;
}

/** Everything the place screen draws. */
export interface PlaceDetail {
  /** Where the garden is, as the space's own location names it. */
  readonly where: string;
  /** The zone, as the You tab already states it. */
  readonly zone: string;
  /** Which map or record named that zone. */
  readonly zoneFrom: string;
  /** The frost dates, the season and the soil gate, in the order they are drawn. */
  readonly figures: readonly PlaceFigure[];
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly warning: string | null;
  /** Where every figure above came from, which is what the disclosure opens. */
  readonly sourceNote: string;
}

/**
 * A frost percentile as a day and a month in the year being lived through.
 *
 * @param today - The date the phone thinks it is, in `YYYY-MM-DD` form.
 * @param dayOfYear - The percentile, as a day number.
 * @returns The day and month, or null when the reference is not a date.
 */
function frostDay(today: string, dayOfYear: number): string | null {
  const date = dateOfDayOfYear(today, dayOfYear);
  return date === null ? null : dayAndMonth(date);
}

/**
 * One row, or nothing where the date behind it could not be placed.
 *
 * @param question - What the row asks.
 * @param day - The day and month, or null.
 * @returns The row, or null.
 */
function dateRow(question: string, day: string | null): PlaceFigure | null {
  return day === null ? null : { question, figure: day };
}

/**
 * The rows about frost, the season and the soil.
 *
 * The temperature the zone is read off comes first, because it is the reason
 * the zone says what it says. Then each band's median, with the end that costs
 * a plant under it: the ninetieth percentile of the spring band is a frost
 * later than the median, and the tenth of the autumn band is one earlier. Those
 * are the two ends a gardener is deciding against, and the other two are not.
 *
 * @param cell - The climate cell.
 * @param today - The date the phone thinks it is.
 * @param units - The gardener's two unit settings.
 * @returns The rows, in the order the screen draws them.
 */
function figuresOf(
  cell: ClimateCell,
  today: string,
  units: UnitPreferences,
): readonly PlaceFigure[] {
  const spring = cell.last_spring_frost;
  const autumn = cell.first_autumn_frost;
  const soilDay = cell.soil_temp_10c_day_of_year;
  const rows: readonly (PlaceFigure | null)[] = [
    {
      question: COLDEST_NIGHT,
      figure: formatMeasurement({ value: cell.mean_annual_extreme_min_c, unit: 'C' }, units),
    },
    dateRow(LAST_FROST, frostDay(today, spring.p50_day_of_year)),
    dateRow(LATER_THAN_THAT, frostDay(today, spring.p90_day_of_year)),
    dateRow(FIRST_FROST, frostDay(today, autumn.p50_day_of_year)),
    dateRow(EARLIER_THAN_THAT, frostDay(today, autumn.p10_day_of_year)),
    { question: GROWING_SEASON, figure: seasonDaysFigure(cell.growing_season_days) },
    soilDay === null
      ? null
      : {
          question: soilWarmEnoughLine(
            formatMeasurement({ value: SOIL_TEMPERATURE_GATE_C, unit: 'C' }, units),
          ),
          figure: frostDay(today, soilDay) ?? '',
        },
  ];
  return rows.filter((row): row is PlaceFigure => row !== null && row.figure.length > 0);
}

/**
 * What the place screen says today.
 *
 * @param season - The gardener's own season, which carries the climate cell and
 *        the space the location came off.
 * @param today - The date the phone thinks it is, in `YYYY-MM-DD` form.
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @returns Everything the screen draws.
 */
export function placeDetail(season: Season, today: string, units: UnitPreferences): PlaceDetail {
  const { climate } = season;
  return {
    // The first space, because where a garden is is an account fact rather than
    // a bed's: `garden-plot.html` states it as the reason a second space is
    // never asked for a postcode. Every space carries the same location.
    where: season.spaces[0].location.label,
    zone: zoneLine(climate.hardiness_zone),
    zoneFrom: ZONE_FROM[climate.zone_source],
    figures: figuresOf(climate, today, units),
    warning: season.climateWarning,
    sourceNote: recordSourceText(CLIMATE_NORMAL_PERIOD_YEARS, climate.source_note),
  };
}
