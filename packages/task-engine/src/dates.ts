import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  lastDayHasPassed,
  type ClimateCell,
} from '@trellis/domain';
import type { CropRecord, CuratedRange } from '@trellis/crop-schema/pure';

import { passDay, type GenerationContext } from './context.js';
import { dateFromLastFrost, dateOfFirstAutumnFrost, usedLateFrostAnchor } from './frost-anchor.js';

/** Days per week, for turning a week-shaped crop field into a date offset. */
const DAYS_PER_WEEK = 7;

/** Hours in a day, for reading a family's window bound as a number of days. */
const HOURS_PER_DAY = 24;

/**
 * The longest run the product ever offers one sowing over, in days.
 *
 * The ceiling of `WINDOW_BOUNDS_BY_FAMILY['sow.direct']`, which is a statement
 * about a card and not about a season: it is how long "sow these seeds any time
 * in the next..." may reach, and `pushSowDirect` clamps every sowing card to it
 * whichever window the card was raised inside.
 *
 * It is the right figure for a crop sown once a season, because there the card
 * and the window are the same thing: a late single sowing is dated to one day by
 * counting the record's own days to maturity back from the frost, and the run
 * around that day is the product's own slack rather than a claim about the crop.
 *
 * It was the wrong figure for a crop sown again and again, and that was the
 * fault fixed here on 20 August 2026. A chain is not one card, so bounding its
 * season by a card's ceiling made "how long a card lives" decide which days of
 * the year a crop may be sown. It left a dead stretch between every succession
 * crop's curated band and its late window: 67 days for radish in Minneapolis and
 * 54 for bush bean, on days all of the bean's own sources say to keep sowing.
 * `lateWindowOpens` below is where that is now decided instead.
 */
const SOW_DIRECT_CARD_MAX_DAYS = WINDOW_BOUNDS_BY_FAMILY['sow.direct'].maxHours / HOURS_PER_DAY;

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

/**
 * Which figure dated a sowing window.
 *
 * Every reader of a window branches on this and on nothing else, because the
 * three are dated from three different curated figures and therefore rest on
 * three different claims. It replaced a `countedBackFromFrost` boolean on
 * 22 August 2026, when the third answer arrived: two of these are late windows
 * anchored on the first autumn frost, so a boolean saying "counted back from the
 * frost" could no longer tell them apart.
 */
export type SowWindowDating =
  /** The record's own offset from the last spring frost, which is the curated band. */
  | 'curated_band'
  /**
   * The record's own days to maturity, counted back from the first autumn frost.
   *
   * The late window of a crop whose second sowing is meant to be picked in the
   * same year it goes in. It is dated by the span, so it cites it whatever the
   * record says about its confidence.
   */
  | 'matures_before_frost'
  /**
   * The record's own germination period, counted back from the first autumn frost.
   *
   * The late window of a crop whose autumn sowing overwinters. What it races is
   * emergence rather than maturity, so the days to maturity are not read at all
   * and a record marking them low does not silence it.
   */
  | 'overwinters'
  /**
   * The day the gardener chose the crop, after every window for it had shut.
   *
   * Not a curated claim at all, and the only dating that is not. See
   * `insisted.ts`, which is where the judgement behind it lives: the shortlist
   * is advice rather than permission, so a crop taken through "Grow it anyway"
   * past its own window is offered the sowing from the day it was taken.
   */
  | 'chosen_after_the_window_shut';

/** One outdoor sowing window, and which of the two ends of the year it came from. */
export interface SowWindow {
  readonly opens: Date;
  readonly closes: Date;
  /** True when the safety asymmetry moved the opening date to the ninth-in-ten frost date. */
  readonly lateAnchored: boolean;
  /**
   * Which figure dated this window, which is what every other reader branches on.
   *
   * Not the same claim as `lateAnchored` above, which is about the spring end of
   * the year: that one says the opening of the curated band was held back to the
   * ninetieth percentile last frost, and it is false on every window this one is
   * a late answer for. This one says which window a sowing falls in, and the
   * justification reads it so a late sowing cites the record's own claim that it
   * has one.
   */
  readonly dating: SowWindowDating;
}

/**
 * The curated band, anchored on the crop's own frost tolerance.
 *
 * Every caller holds a cell and a year rather than a generation context, because
 * onboarding narrows a shortlist against these dates before any context exists.
 * A context-shaped call sat on top of this until 20 August 2026, for the
 * succession chain to read the band with; the chain now reads the last day the
 * crop may be sown outdoors instead, and nothing else ever wanted it.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The window, and whether the safety anchor moved its opening date.
 */
function frostAnchoredWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
): SowWindow {
  const tolerance = crop.suitability.frost_tolerance;
  return {
    opens: dateFromLastFrost(climate, year, weeks.min, tolerance),
    closes: dateFromLastFrost(climate, year, weeks.max, tolerance),
    lateAnchored: usedLateFrostAnchor(climate, year, weeks.min, tolerance),
    dating: 'curated_band',
  };
}

/**
 * Days from putting a seed in to taking the first harvest off it.
 *
 * Derived from the record rather than assumed, because `days_to_maturity` is not
 * always counted from the same event. A `sowing` basis states the span outright.
 * A `transplant` basis states the second half of it, and the first half is the
 * lead time under cover the same group carries, so the two add up. Any other
 * basis is anchored to a calendar date or to a whole year and gives no span at
 * all; the crop linter refuses to let a succession crop use one.
 *
 * @param crop - The curated record.
 * @returns The longest span the record supports, or null when it supports none.
 */
export function daysFromSowingToHarvest(crop: CropRecord): number | null {
  const maturity = crop.sowing.days_to_maturity.max;
  if (crop.sowing.days_to_maturity_basis === 'sowing') return maturity;
  if (crop.sowing.days_to_maturity_basis !== 'transplant') return null;
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  return lead === undefined ? null : maturity + Math.round(lead.max * DAYS_PER_WEEK);
}

/**
 * The last day a sowing of this crop can go in and still be picked.
 *
 * Two curated figures and nothing else: the record's own days to maturity and
 * the climate cell's own first autumn frost, taken at the percentile the crop's
 * frost tolerance selects. A sowing after it is seed spent for nothing, which is
 * the failure the whole calculation exists to prevent.
 *
 * The cell passed in is whatever the caller planned against, which for every
 * caller in the product is the cell the terrain guard returned, so a mountain
 * garden stops sowing sooner without this function knowing anything about
 * terrain.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The day, or null where the record supports no span.
 */
export function lastSowingThatMatures(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): Date | null {
  const span = daysFromSowingToHarvest(crop);
  if (span === null) return null;
  return addDays(dateOfFirstAutumnFrost(climate, year, crop.suitability.frost_tolerance), -span);
}

/**
 * Every outdoor sowing window this crop has this year, earliest first.
 *
 * **A sowing window has two ends and they come from different places.** It opens
 * on the curated offset from the last spring frost, which is the end the sources
 * publish and the end this product has always trusted. Its far end is a
 * different matter: thirteen records carry a conflict note about this field and
 * ten of them say the closing is the curator's own bound rather than a figure
 * any source states. The radish note puts it plainest, and nine others say the
 * same of their own crop: "No consulted source states when the spring window
 * closes ... That half of the field is unsupported by a number ... The soil
 * temperature gate in the same group is the check that actually protects the
 * sowing."
 *
 * Read as a refusal, that unsupported bound is what left a gardener who set a
 * garden up in August with nothing they could sow. So the curated band stays
 * exactly what it is, the spring sowing, and a second window ends the year,
 * closing on the last day a sowing still reaches picking before the frost.
 * Where that second window opens is `lateWindowOpens` below, and it is the
 * record's own answer rather than a number this file chose.
 *
 * **Whether a crop has that second window is the record's answer and not this
 * function's.** `sowing.late_sowing_habit` carries it, because when a crop may
 * be sown is agronomic advice and a beginner given the wrong one loses their
 * first crop. Nineteen records state a late sowing three extension services name
 * them for, nine state that they have none, and seven have not been curated for
 * it at all and fall back to the arithmetic below, which is what the last two
 * lines are for and what they lose the day the last of those seven is answered.
 *
 * There is one window rather than two wherever the frost arithmetic runs out
 * before the curated band does, because a second window inside the first would
 * say nothing.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The windows, earliest first.
 */
export function outdoorSowWindows(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
): readonly SowWindow[] {
  const spring = frostAnchoredWindow(crop, climate, year, weeks);
  const late = lastLateSowing(crop, climate, year);
  if (late === null || late.on.getTime() <= spring.closes.getTime()) return [spring];
  return [spring, lateWindowEndingOn(crop, spring, late)];
}

/** The last day a late sowing of this crop goes in, and which figure said so. */
interface LateSowingEnd {
  readonly on: Date;
  readonly dating: SowWindowDating;
}

/**
 * The end of the crop's late window, or null where the record states none.
 *
 * The one place `sowing.late_sowing_habit` is turned into a date, so the two
 * habits that claim a late sowing cannot come to be dated in two different files.
 * They are dated from different figures because they are different claims:
 *
 * - `counted_back_from_frost` is a sowing meant to be picked in the year it goes
 *   in, so what shuts it is the last day the crop still reaches picking.
 * - `overwinters_from_autumn_sowing` is a sowing meant to stand through the
 *   winter, so maturity is not what it is racing and reading days to maturity
 *   would date it by the wrong thing. `lastSowingThatEmergesBeforeFrost` is the
 *   figure it is dated by instead, and the enumeration's own rationale is where
 *   the three publications behind that reading are named.
 *
 * A record that has not been curated for the field at all keeps the countback,
 * which is the fallback the enumeration's `not_curated` value exists to make
 * visible.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The end of the late window, or null where the record supports none.
 */
function lastLateSowing(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): LateSowingEnd | null {
  const habit = crop.sowing.late_sowing_habit;
  if (habit === 'none') return null;
  if (habit === 'overwinters_from_autumn_sowing') {
    return { on: lastSowingThatEmergesBeforeFrost(crop, climate, year), dating: 'overwinters' };
  }
  const matures = lastSowingThatMatures(crop, climate, year);
  return matures === null ? null : { on: matures, dating: 'matures_before_frost' };
}

/**
 * The last day an overwintering sowing can go in and still come up before winter.
 *
 * **Emergence rather than maturity, which is the whole of what this habit
 * changes.** An autumn sowing that overwinters is not racing the frost to a
 * harvest; it is racing it to a seedling, and every source behind the value says
 * so by describing plants left in the ground through the winter. So the figure
 * counted back is the record's own germination period, taken at its slow end
 * because a seed sown into cooling soil is the slow case, and the anchor is the
 * same first autumn frost every other late date is read off. The crop's own
 * frost tolerance still selects the percentile, so a crop a frost kills is
 * planned against the early end of the band here exactly as it is everywhere.
 *
 * The record's `sowing.days_to_maturity` is not read at all, which is what lets
 * this window exist on a record that marks that figure low. A window dated off a
 * figure the curator will not stand behind is what `sowing-confidence.ts`
 * silences, and this one is not dated off it.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The day, which every record supports because the schema requires the figure.
 */
function lastSowingThatEmergesBeforeFrost(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): Date {
  const frost = dateOfFirstAutumnFrost(climate, year, crop.suitability.frost_tolerance);
  return addDays(frost, -crop.sowing.germination_days.max);
}

/**
 * The late window, held off the front so it can never open the season early.
 *
 * Its opening is floored at the day the curated band closed, whichever shape
 * `lateWindowOpens` gives it. The opening of that band is the end of the field
 * the sources do publish, and widening it would be the one change that could put
 * a seed in the ground before any source says it may go there. The floor is also
 * why the two windows can never overlap: the late one starts where the curated
 * one stopped at the earliest.
 *
 * @param crop - The curated record, which says how often this crop is sown.
 * @param spring - The curated band for the same crop and year.
 * @param late - The last day a late sowing goes in, and which figure said so.
 * @returns The late window.
 */
function lateWindowEndingOn(crop: CropRecord, spring: SowWindow, late: LateSowingEnd): SowWindow {
  return {
    opens: lateWindowOpens(crop, spring, late.on),
    closes: late.on,
    // The safety asymmetry is a spring anchor. Nothing about a date counted back
    // from the autumn frost was moved by it.
    lateAnchored: false,
    dating: late.dating,
  };
}

/**
 * The day the late window opens, which `sowing.succession_habit` decides.
 *
 * **The far end of the curated band is where the sources stop naming dates, not
 * where sowing stops**, and the records say so themselves. Thirteen of them
 * carry a conflict note on that field. Eight say the closing is the curator's
 * own bound or a derivation rather than a published figure. The two that are now
 * published, bush bean and sweet corn after #196, are both Georgia's interval to
 * the second planting, a count of weeks that says the window is still open at
 * three rather than shut, and both notes end with the same sentence: what this
 * field never states is when the season closes, which is `late_sowing_habit`
 * counted back from the first autumn frost. This function is that countback's
 * other end, so it may not take the band's far end for a season bound.
 *
 * So what the product may say after the band shuts is the record's other curated
 * claim about sowing, and the two answers are different in kind:
 *
 * - `interval` is the record saying this crop is sown again every so many days
 *   for as long as its own window and the frost allow, and the sources behind
 *   that field say it in as many words: Utah State has bush beans sown "every
 *   14-21 days until mid-July" and radish "at 10 day intervals ... throughout
 *   the year", and Maryland has radish "every five days for several plantings".
 *   None of them names a day between the band and the frost cutoff on which the
 *   crop may not go in, so the late window runs the whole stretch and the season
 *   is what closes it. This is the half that changed.
 * - `single_sowing` is one sowing a season, and Iowa State's rule dates it to a
 *   single day: work the crop's own days to maturity back from the first autumn
 *   frost. There the window and the card are the same thing, so the run around
 *   that day stays the product's own slack, `SOW_DIRECT_CARD_MAX_DAYS`. Nothing
 *   about a crop sown once is a claim this change had any evidence to widen.
 *
 * @param crop - The curated record.
 * @param spring - The curated band for the same crop and year.
 * @param last - The last day a sowing still reaches picking.
 * @returns The opening, never earlier than the day the curated band closed.
 */
function lateWindowOpens(crop: CropRecord, spring: SowWindow, last: Date): Date {
  if (crop.sowing.succession_habit === 'interval') return spring.closes;
  const run = addDays(last, -SOW_DIRECT_CARD_MAX_DAYS);
  return run.getTime() > spring.closes.getTime() ? run : spring.closes;
}

/**
 * The sowing window a sowing made now would fall in, or null when the year is out.
 *
 * The earliest window that has not already closed, which is the spring band for
 * most of the year and the late one after it. A crop past both has no sowing
 * left this season.
 *
 * **A window is open for the whole of the day it closes on.** `closes` is the
 * midnight that starts that day rather than the instant it ends, so comparing an
 * instant against it directly threw the closing day away from one millisecond
 * past midnight. It read correctly only for a caller holding a midnight of its
 * own, which the season replay does and the scheduled pass does not: the pass
 * runs at five in the gardener's morning, so on the last day of a window it
 * refused the very sowing the replay had planned. `lastDayHasPassed` is the one
 * definition of when a day named as a deadline is over.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param at - The instant the pass is running at.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The window, or null.
 */
export function nextSowWindow(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  weeks: CuratedRange,
): SowWindow | null {
  const windows = outdoorSowWindows(crop, climate, at.getUTCFullYear(), weeks);
  return windows.find((window) => !lastDayHasPassed(window.closes, at)) ?? null;
}

/**
 * The last outdoor sowing window this crop has this year.
 *
 * What the generator reads when it has run out of window, so the reason a
 * gardener's crop is not being offered names a date rather than a season.
 *
 * **The whole window rather than its closing day**, as of 21 August 2026,
 * because the day alone does not say what shut it. `SowWindow.dating` is the
 * difference and it changes the sentence: a late window really did end where the
 * frost left no time to reach picking, an overwintering one ended where the seed
 * could no longer come up before the cold, and a crop whose record states no
 * late sowing simply ran out of the band its own sources publish. Cantaloupe is the
 * second of those and was told the first: its band shuts on 5 May, its own frost
 * countback allows a sowing to 2 July, and the held reason blamed a frost eight
 * weeks after the real deadline.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The last window, which is the curated band where the record has no other.
 */
export function lastOutdoorSowingWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
  weeks: CuratedRange,
): SowWindow {
  const windows = outdoorSowWindows(crop, climate, year, weeks);
  return windows[windows.length - 1] ?? frostAnchoredWindow(crop, climate, year, weeks);
}

/**
 * The date this crop is set out in this climate.
 *
 * The indoor sowing window and the hardening off window are both counted back
 * from it, so it is derived once. A tender crop is held to the late frost
 * percentile inside `dateFromLastFrost`, which is where that asymmetry lives.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param crop - The curated record.
 * @returns The planting-out date, or null when the record never transplants.
 */
export function plantOutDate(context: GenerationContext, crop: CropRecord): Date | null {
  return plantOutDay(crop, context.climate, passDay(context).getUTCFullYear());
}

/**
 * The same date, for the callers that hold a cell rather than a context.
 *
 * The one-line shape `plantOutDate` above takes over this, and for the reason
 * `frostAnchoredWindow` takes a cell too: onboarding narrows a shortlist against
 * these dates before any generation context exists.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The planting-out date, or null when the record never transplants.
 */
function plantOutDay(crop: CropRecord, climate: ClimateCell, year: number): Date | null {
  const offset = crop.sowing.transplant_weeks_relative_to_last_frost;
  if (offset === undefined) return null;
  return dateFromLastFrost(climate, year, offset.min, crop.suitability.frost_tolerance);
}

/** The three dates the indoor sowing window is bounded by, and what closes it. */
export interface IndoorSowWindow {
  readonly opens: Date;
  readonly closes: Date;
  readonly plantOut: Date;
  /** The record's own shortest lead time, in weeks, which is what closes it. */
  readonly leadWeeks: number;
}

/**
 * The window this crop may be sown under cover in, or null where it is not.
 *
 * **One window a year, and both its ends are counted back from the day the
 * plants go out.** The record publishes a lead time as a range, so the far end
 * of that range opens the window and the near end closes it: a kale sown less
 * than four weeks before planting out is not a transplant that will be ready.
 *
 * It lives here rather than in `generate.ts`, where it was until 20 August 2026,
 * because three callers need the same answer and none may derive it separately.
 * `ruleSowIndoor` asks when the window is open so it can offer the job,
 * onboarding's crop shortlist asks whether it has shut so it can stop offering a
 * crop nothing can be sown from, and `acquire.ts` reads both ends: the opening
 * dates the seed backwards and the closing is the day that seed stops buying
 * anything this year. While only the rule held it, the shortlist modelled no
 * indoor window at all: it offered kale on every day of the Minneapolis year and
 * kale can never be sown there after the middle of February.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The window, or null when the record does not raise this crop under cover.
 */
export function indoorSowWindow(
  crop: CropRecord,
  climate: ClimateCell,
  year: number,
): IndoorSowWindow | null {
  const lead = crop.sowing.sow_indoor_weeks_before_transplant;
  const plantOut = plantOutDay(crop, climate, year);
  if (lead === undefined || plantOut === null) return null;
  return {
    opens: addDays(plantOut, -Math.round(lead.max * DAYS_PER_WEEK)),
    closes: addDays(plantOut, -Math.round(lead.min * DAYS_PER_WEEK)),
    plantOut,
    leadWeeks: lead.min,
  };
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
 * @param context - The generation context, which carries the pass's own day and the climate.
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
