import type { CropRecord } from '@trellis/crop-schema/pure';
import { addDays, differenceInDays, fromDayOfYear, type ClimateCell } from '@trellis/domain';
import { dateFromLastFrost } from '@trellis/task-engine';

/**
 * Where a crop sits inside the gardener's own season.
 *
 * The shortlist draws a bar under every crop it offers, and the bar is the
 * argument the sentence beside it makes: "every bar fits inside your season".
 * A row that only said "ready in 25 to 45 days" would leave the gardener to do
 * the arithmetic against two frost dates they read one screen ago.
 *
 * Both ends are derived, and by the same function the scheduler will use.
 * `dateFromLastFrost` anchors the day the crop can go in on the crop's own
 * weeks-relative-to-last-frost offset, held to the ninth-in-ten frost date
 * where the crop is tender; the day it is ready is that plus the record's own
 * days to maturity. Nothing here estimates: a crop whose record states no
 * outdoor offset has no bar rather than a guessed one.
 *
 * The track runs between the two dates the gardener read at step 1c, which are
 * the median last spring frost and the median first autumn one.
 */

/** Where a bar starts and how long it runs, each as a share of the season. */
export interface SeasonSpan {
  /** How far along the season it starts, from nought to one. */
  readonly start: number;
  /** How much of the season it takes, from nought to one. */
  readonly length: number;
  /** True where it runs past the first frost, which the plant list draws hatched. */
  readonly overruns: boolean;
}

/**
 * The day this crop can first go into the ground, in the gardener's climate.
 *
 * A direct-sown crop takes its own outdoor offset. A crop that is only ever
 * transplanted takes the day it is set out, which is the same anchor read from
 * a different field. A record that states neither cannot be dated, which is a
 * gap in the record rather than something to fill in here.
 *
 * @param crop - The curated record.
 * @param climate - The cell for this place, after the terrain guard.
 * @param year - The season being drawn.
 * @returns The day, or null where the record does not date this crop.
 */
export function goesInOn(crop: CropRecord, climate: ClimateCell, year: number): Date | null {
  const offset =
    crop.sowing.sow_outdoor_weeks_relative_to_last_frost ??
    crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(climate, year, offset.min, crop.suitability.frost_tolerance);
}

/**
 * Where this crop's bar sits on the season track.
 *
 * A crop that starts before the track opens is clamped to its start, because a
 * bar cannot begin off the left of its own track and the date it begins on is
 * already stated in words beside it. A crop that runs past the end keeps its
 * bar inside the track and says so, which is what the plant list hatches.
 *
 * @param crop - The curated record.
 * @param climate - The cell for this place, after the terrain guard.
 * @param year - The season being drawn.
 * @returns The span, or null where the record does not date this crop.
 */
export function seasonSpanFor(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): SeasonSpan | null {
  const goesIn = goesInOn(crop, climate, year);
  if (goesIn === null) return null;
  const opens = fromDayOfYear(year, climate.last_spring_frost.p50_day_of_year);
  const season = climate.growing_season_days;
  const ready = addDays(goesIn, crop.sowing.days_to_maturity.max);
  const start = clamped(differenceInDays(opens, goesIn) / season);
  const finish = differenceInDays(opens, ready) / season;
  return {
    start,
    length: Math.min(1 - start, Math.max(0, finish - start)),
    overruns: finish > 1,
  };
}

/** A share of the season, held inside the track it is drawn on. */
function clamped(share: number): number {
  return Math.min(1, Math.max(0, share));
}
