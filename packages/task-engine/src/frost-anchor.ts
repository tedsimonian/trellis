import type { ClimateCell, FrostTolerance } from '@trellis/domain';
import { fromDayOfYear } from '@trellis/domain';

/**
 * Days in a week, for converting a crop record's week offsets into dates.
 *
 * Crop records state frost-relative timing in weeks because that is the unit
 * every extension service publishes it in.
 */
const DAYS_PER_WEEK = 7;

/**
 * The frost tolerances for which the safety margin applies.
 *
 * Plan section 7.7 point 4: sowing a week late costs a week, and sowing a week
 * early into a frost costs the whole plant. So for a crop that a frost kills,
 * the generator does not trust the average last frost date. It takes the later
 * of the record's own offset from the average and the date by which nine years
 * in ten have finished frosting.
 *
 * This is a rule the record encodes through `frost_tolerance` rather than a
 * judgement made at task time, which is what the plan asks for.
 */
const TOLERANCES_NEEDING_SAFETY_MARGIN: readonly FrostTolerance[] = ['tender', 'very_tender'];

/**
 * Turns a week offset from the last spring frost into a calendar date.
 *
 * Sources phrase frost-relative timing against two different anchors without
 * saying so. Colorado State's "2 to 4 weeks before the average last spring
 * frost" is the mean date; Maryland's "after all danger of frost has passed" is
 * the late end of the band. Recording both as a plain offset and then choosing
 * the anchor by frost tolerance keeps the record simple and puts the safety
 * where it belongs.
 *
 * @param climate - The precomputed cell for the garden's coordinate.
 * @param year - The season being planned.
 * @param weeksFromLastFrost - The record's offset. Negative is before the frost.
 * @param tolerance - The crop's frost tolerance, which selects the anchor.
 * @returns The calendar date, at UTC midnight.
 */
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

/**
 * The date the first autumn frost is planned against.
 *
 * The mirror of `dateFromLastFrost`, and it inherits the same asymmetry for the
 * same reason. A crop a frost kills is planned against the tenth percentile,
 * meaning the date one autumn in ten has already frosted by, because the cost of
 * being wrong at this end is the whole crop rather than a week of season. A
 * hardy crop is planned against the average, because a hardy crop standing in a
 * light frost is not a loss.
 *
 * The cell passed in is whatever the caller planned against, which for every
 * caller in the product is the cell the terrain guard returned. Where the guard
 * fired, this band has already been pulled 34 days earlier, so a mountain garden
 * stops sowing that much sooner without this function knowing anything about
 * terrain. Passing the raw cell from `data/climate` here would undo the guard.
 *
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @param tolerance - The crop's frost tolerance, which selects the percentile.
 * @returns The calendar date, at UTC midnight.
 */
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

/**
 * The day the growing season ends, which is the median first autumn frost.
 *
 * The other half of `growing_season_days`, and the one date in the product that
 * means "the season is over". `replaySeason` walks its plan to it, the season
 * sheet counts its own weeks to it, and `end.ts` ends a tender plant on it, so
 * all three are readings of one number and cannot disagree about when a season
 * stops.
 *
 * **The median rather than the tenth percentile, which is the opposite of the
 * choice above and deliberately so.** `dateOfFirstAutumnFrost` takes the early
 * end for a crop a frost kills because the cost of being wrong when *planning*
 * is a whole crop planted into a frost. The cost of being wrong when *ending* is
 * the mirror of it: a product that declared a plant dead three weeks early would
 * stop telling the gardener to pick fruit that is standing in front of them, and
 * nine autumns in ten it would be wrong to. So planning takes the cautious end
 * and ending takes the expected one.
 *
 * The cell passed in is whatever the caller planned against, so a garden the
 * terrain guard moved gets its shortened season here too.
 *
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The calendar date, at UTC midnight.
 */
export function endOfTheGrowingSeason(climate: ClimateCell, year: number): Date {
  return fromDayOfYear(year, climate.first_autumn_frost.p50_day_of_year);
}

/** Whether the safety margin applied, so the justification can say so honestly. */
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
