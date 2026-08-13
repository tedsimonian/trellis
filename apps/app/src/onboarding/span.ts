import type { CropRecord } from '@trellis/crop-schema/pure';
import { addDays, differenceInDays, fromDayOfYear, type ClimateCell } from '@trellis/domain';
import { dateFromLastFrost, nextSowWindow } from '@trellis/task-engine';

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
 * The day this crop can next go into the ground, on or after a date.
 *
 * Not `goesInOn`, which answers when the season opens for a crop and therefore
 * answers with a spring date all year round. This answers the question the
 * shortlist's own sentence asks: what month does the work on this list start in.
 * A crop whose window is already open answers with the day being asked about,
 * because that is when it can go in.
 *
 * @param crop - The curated record.
 * @param climate - The cell for this place, after the terrain guard.
 * @param at - The day being asked about.
 * @returns The day, or null where the record does not date this crop or the year
 *          has run out for it.
 */
function nextGoesInOn(crop: CropRecord, climate: ClimateCell, at: Date): Date | null {
  const opens = nextOpeningFor(crop, climate, at);
  if (opens === null) return null;
  return opens.getTime() > at.getTime() ? opens : at;
}

/**
 * The opening of the next chance this crop has, whichever way it is started.
 *
 * A direct-sown crop takes the opening of the window a sowing would now fall in,
 * which is the engine's own answer and therefore the same day the sowing task
 * will carry. A crop that is only ever transplanted has no such window, so it
 * takes the day it is set out.
 *
 * @param crop - The curated record.
 * @param climate - The cell for this place, after the terrain guard.
 * @param at - The day being asked about.
 * @returns The opening, or null.
 */
function nextOpeningFor(crop: CropRecord, climate: ClimateCell, at: Date): Date | null {
  const outdoor = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (outdoor === undefined) return goesInOn(crop, climate, at.getUTCFullYear());
  return nextSowWindow(crop, climate, at, outdoor)?.opens ?? null;
}

/**
 * The day the work on a shortlist starts, which is the earliest of its crops.
 *
 * The sentence under the shortlist's heading names the month it opens in, and it
 * used to take that month from the median last spring frost: a gardener setting
 * a garden up in August read "starting in April". The list is now narrowed to
 * what can still be sown, so the month it opens in is the month of its own
 * earliest crop.
 *
 * @param crops - The curated records the shortlist offers.
 * @param climate - The cell for this place, after the terrain guard.
 * @param at - The day being asked about.
 * @returns The day, or null where none of them can be dated.
 */
export function shortlistOpensOn(
  crops: readonly CropRecord[],
  climate: ClimateCell,
  at: Date,
): Date | null {
  const days = crops
    .map((crop) => nextGoesInOn(crop, climate, at))
    .filter((day): day is Date => day !== null);
  const earliest = Math.min(...days.map((day) => day.getTime()));
  return days.length === 0 ? null : new Date(earliest);
}

/**
 * Where this crop's bar sits on the season track.
 *
 * A crop that starts before the track opens is clamped to its start, because a
 * bar cannot begin off the left of its own track and the date it begins on is
 * already stated in words beside it. A crop that runs past the end keeps its
 * bar inside the track and says so, which is what the plant list hatches.
 *
 * The bar begins where the crop can next go in rather than where its season
 * opens, which are the same day for most of the year and are not in August. The
 * sentence over the list names the month the list starts in, so a bar drawn at
 * the left of the track under the word August would argue against it, and the
 * bar is the argument.
 *
 * @param crop - The curated record.
 * @param climate - The cell for this place, after the terrain guard.
 * @param at - The day the list is being drawn on.
 * @returns The span, or null where the record does not date this crop.
 */
export function seasonSpanFor(crop: CropRecord, climate: ClimateCell, at: Date): SeasonSpan | null {
  const goesIn = nextGoesInOn(crop, climate, at);
  if (goesIn === null) return null;
  const year = at.getUTCFullYear();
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
