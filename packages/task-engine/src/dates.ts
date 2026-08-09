import { addDays } from '@trellis/domain';
import type { CropRecord, CuratedRange } from '@trellis/crop-schema/pure';

import type { GenerationContext } from './context.js';
import { dateFromLastFrost, usedLateFrostAnchor } from './frost-anchor.js';

/** Days per week, for turning a week-shaped crop field into a date offset. */
const DAYS_PER_WEEK = 7;

/*
 * The dates a crop's own record implies in this climate.
 *
 * They live apart from the rules that emit tasks because two callers need the
 * same answer and neither may derive it separately. A sowing rule asks when the
 * window opens so it can offer the job; the acquisition rule asks the same
 * question so it can date the job backwards from it. If those two ever
 * disagreed, the product would tell a gardener to get seed for a day it does
 * not sow on.
 */

/** The frost-anchored outdoor sowing window, and whether the late anchor set it. */
export interface SowWindow {
  readonly opens: Date;
  readonly closes: Date;
  /** True when the safety asymmetry moved the opening date to the ninth-in-ten frost date. */
  readonly lateAnchored: boolean;
}

/**
 * The outdoor sowing window for this year, anchored on the crop's frost tolerance.
 *
 * @param context - The generation context, which carries the clock and the climate.
 * @param crop - The curated record.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The window, and whether the safety anchor moved its opening date.
 */
export function sowDirectWindow(
  context: GenerationContext,
  crop: CropRecord,
  weeks: CuratedRange,
): SowWindow {
  const year = context.at.getUTCFullYear();
  const tolerance = crop.suitability.frost_tolerance;
  return {
    opens: dateFromLastFrost(context.climate, year, weeks.min, tolerance),
    closes: dateFromLastFrost(context.climate, year, weeks.max, tolerance),
    lateAnchored: usedLateFrostAnchor(context.climate, year, weeks.min, tolerance),
  };
}

/**
 * The date this crop is set out in this climate.
 *
 * The indoor sowing window and the hardening off window are both counted back
 * from it, so it is derived once. A tender crop is held to the late frost
 * percentile inside `dateFromLastFrost`, which is where that asymmetry lives.
 *
 * @param context - The generation context, which carries the clock and the climate.
 * @param crop - The curated record.
 * @returns The planting-out date, or null when the record never transplants.
 */
export function plantOutDate(context: GenerationContext, crop: CropRecord): Date | null {
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(
    context.climate,
    context.at.getUTCFullYear(),
    offset.min,
    crop.suitability.frost_tolerance,
  );
}

/**
 * The first day this crop may be sown under cover.
 *
 * Counted back from the day the plants go out, because that is how the sources
 * publish it and therefore how the record states it.
 *
 * @param context - The generation context, which carries the clock and the climate.
 * @param crop - The curated record.
 * @returns The day the indoor sowing window opens, or null when the record does
 *          not raise this crop under cover.
 */
export function indoorSowingOpens(context: GenerationContext, crop: CropRecord): Date | null {
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  const plantOut = plantOutDate(context, crop);
  if (lead === undefined || plantOut === null) return null;
  return addDays(plantOut, -Math.round(lead.max * DAYS_PER_WEEK));
}

/**
 * The first day of the hardening-off run, counted back from planting out.
 *
 * Backwards, because that is the only end of it that is fixed: the plants go out
 * when the frosts have finished, and the run has to have finished by then. The
 * planting-out date it counts back from is `plantOutDate` above, which reads
 * `context.climate`. That is the cell the terrain guard has already moved where
 * the frost dates could not be trusted, so in mountain terrain this date moves
 * with it and a gardener there does not start hardening off a fortnight early
 * and plant out into a frost. Handing this function a raw cell from
 * `data/climate` would undo the guard.
 *
 * Two callers need the same answer and neither may derive it separately: the
 * hardening rule asks when the run opens so it can offer the first day, and the
 * acquisition rule asks the same question so it can date a bought plant
 * backwards from it. A bought plant is needed by the day the run starts and not
 * by the day it goes in the ground, which is a fortnight of season apart.
 *
 * @param context - The generation context, which carries the clock and the climate.
 * @param crop - The curated record.
 * @returns The day the run opens, or null when the record does not publish a
 *          hardening period or a planting-out date.
 */
export function hardeningOffOpens(context: GenerationContext, crop: CropRecord): Date | null {
  const days = crop.sowing.hardening_off_days;
  const plantOut = plantOutDate(context, crop);
  if (days === undefined || plantOut === null) return null;
  return addDays(plantOut, -Math.round(days.max));
}
