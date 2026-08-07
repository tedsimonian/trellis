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
