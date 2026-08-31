import {
  CLIMATE_NORMAL_PERIOD_YEARS,
  SOIL_TEMPERATURE_GATE_C,
  formatMeasurement,
  type ClimateCell,
  type UnitPreferences,
} from '@trellis/domain';

import { dateOfDayOfYear, dayAndMonth } from '../day/calendar';
import { measured, type TableFigure } from '../figures';
import type { AccountCity } from './city';
import {
  COLDEST_NIGHT,
  EARLIER_THAN_THAT,
  FIRST_FROST,
  GROWING_SEASON,
  LAST_FROST,
  LATER_THAN_THAT,
  WHAT_A_CITY_PLANS,
  ZONE_FROM,
  bedsKeepTheirCity,
  recordSourceText,
  seasonDaysFigure,
  soilWarmEnoughLine,
  zoneLine,
} from './copy';

/**
 * What the city screen states, read off the climate cell and nothing else.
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

/** Everything the city screen draws. */
export interface PlaceDetail {
  /** The city, as the place the gardener chose names it. */
  readonly where: string;
  /** What that city is for, which is the line under it. */
  readonly what: string;
  /** The zone, as the You tab already states it. */
  readonly zone: string;
  /** Which map or record named that zone. */
  readonly zoneFrom: string;
  /** The frost dates, the season and the soil gate, in the order they are drawn. */
  readonly figures: readonly TableFigure[];
  /** What the terrain guard said about this place, or null where it said nothing. */
  readonly warning: string | null;
  /** Where every figure above came from, which is what the disclosure opens. */
  readonly sourceNote: string;
  /** What changing it would and would not do, at the foot of the screen. */
  readonly foot: string;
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
function dateRow(name: string, day: string | null): TableFigure | null {
  return day === null ? null : { name, answer: [measured(day)] };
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
): readonly TableFigure[] {
  const spring = cell.last_spring_frost;
  const autumn = cell.first_autumn_frost;
  const soilDay = cell.soil_temp_10c_day_of_year;
  const rows: readonly (TableFigure | null)[] = [
    {
      name: COLDEST_NIGHT,
      answer: [
        measured(formatMeasurement({ value: cell.mean_annual_extreme_min_c, unit: 'C' }, units)),
      ],
    },
    dateRow(LAST_FROST, frostDay(today, spring.p50_day_of_year)),
    dateRow(LATER_THAN_THAT, frostDay(today, spring.p90_day_of_year)),
    dateRow(FIRST_FROST, frostDay(today, autumn.p50_day_of_year)),
    dateRow(EARLIER_THAN_THAT, frostDay(today, autumn.p10_day_of_year)),
    { name: GROWING_SEASON, answer: [measured(seasonDaysFigure(cell.growing_season_days))] },
    soilDay === null
      ? null
      : dateRow(
          soilWarmEnoughLine(
            formatMeasurement({ value: SOIL_TEMPERATURE_GATE_C, unit: 'C' }, units),
          ),
          frostDay(today, soilDay),
        ),
  ];
  return rows.filter((row): row is TableFigure => row !== null);
}

/**
 * What the city screen says today.
 *
 * **It reads the city and never the garden.** The city a new bed is planned
 * against is the account's own answer, and `you/city.ts` is where it comes
 * from: before a gardener has ever changed it that is the place their garden is
 * in, and afterwards it is the place they chose. Reading the first space
 * instead would have the screen state a city the gardener had already replaced.
 *
 * @param city - The city a new bed is planned against.
 * @param today - The date the phone thinks it is, in `YYYY-MM-DD` form.
 * @param units - The gardener's two unit settings, which every figure is written in.
 * @param beds - How many spaces the gardener has, which the foot sentence counts.
 * @returns Everything the screen draws.
 */
export function placeDetail(
  city: AccountCity,
  today: string,
  units: UnitPreferences,
  beds: number,
): PlaceDetail {
  const { climate } = city;
  return {
    where: city.location.label,
    what: WHAT_A_CITY_PLANS,
    zone: zoneLine(climate.hardiness_zone),
    zoneFrom: ZONE_FROM[climate.zone_source],
    figures: figuresOf(climate, today, units),
    warning: city.climateWarning,
    sourceNote: recordSourceText(CLIMATE_NORMAL_PERIOD_YEARS, climate.source_note),
    foot: bedsKeepTheirCity(beds, city.location.label),
  };
}
