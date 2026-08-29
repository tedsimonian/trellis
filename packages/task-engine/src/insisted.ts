import type { CuratedRange } from '@trellis/crop-schema/pure';
import {
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  lastDayHasPassed,
  parseIsoDate,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';

import { passDay, type GenerationContext, type ResolvedPlanting } from './context.js';
import {
  indoorSowWindow,
  lastOutdoorSowingWindow,
  type IndoorSowWindow,
  type SowWindow,
} from './dates.js';
import { sowingOutlookFor } from './sowing-outlook.js';

/**
 * The sowing a gardener asked for after every window for it had shut.
 *
 * **The shortlist is advice and never permission**, which is the captain's own
 * ruling of 24 August 2026: "a user can still grow a crop at any point, we only
 * suggest never hard gate". `scenario-plant-list.html` has said the same thing
 * since it was drawn, in a rule of its own: "it never refuses ... Grow it anyway
 * is a real control."
 *
 * It was not one. Pressing it on a row reading `Past its sowing window` wrote a
 * planting the sowing rules then declined every morning for the rest of the
 * year, so the crop was chosen, no card was ever offered for it, and there was
 * nothing anywhere to press. That is worse than a refusal, because it looks like
 * the product agreed.
 *
 * So a planting the gardener chose **after** the last window for it shut is
 * offered its sowing from the day they chose it. Nothing else about the job
 * changes: it is the same rule, the same template, the same figures and the same
 * card, which is what "the same as growing it in season" has to mean if the
 * control is real.
 *
 * **Two things have to be true, and the first is the one the gardener saw.**
 * `sowingOutlookFor` is the single judgement the plant list and the sowing rules
 * already share, and `shut` is the answer that drew the row reading `Past its
 * sowing window` with `Grow it anyway` under it. So the insistence is honoured
 * exactly where that row was the one pressed, and a crop with a real window
 * still ahead of it is untouched: basil chosen on 15 April is past its sowing
 * under cover and three weeks short of sowing outdoors, and what it needs is the
 * May window rather than a second card today.
 *
 * **The second is the day they chose it, and it is already stored.** `plantings.stage_entered_on` is the day a planting was written and
 * nothing moves it while the planting is still only chosen, so a crop chosen in
 * April whose window ran out in May is untouched by this: that gardener was
 * offered the sowing and did not take it, and the diary's own entry saying the
 * sowing time ran out is the honest record of it. Only a crop chosen after the
 * door had already closed can have been an insistence.
 *
 * **It is not a window in the sense the rest of `dates.ts` means one.** Every
 * other window is a curated claim about when a crop may go in. This one is the
 * gardener's own claim, so it cites no curated calendar field, it makes no
 * promise that the crop will finish, and it is exactly one card long. The
 * product suggests once and then gets out of the way.
 */

/** Hours in a day, for reading a family's window bound as a number of days. */
const HOURS_PER_DAY = 24;

/** The two families a seed going into the ground can be asked for through. */
type SowingFamily = Extract<TaskFamily, 'sow.direct' | 'sow.indoor'>;

/** The two dates an insisted sowing is offered between. */
interface InsistedSowing {
  readonly opens: Date;
  readonly closes: Date;
}

/**
 * How long the one card stands, which is the family's own ceiling.
 *
 * The longest run the product ever offers one sowing over, taken from the same
 * table `windowWithinBand` clamps every sowing card to. It is the right figure
 * for exactly the reason `dates.ts` gives for reading it on a single late
 * sowing: there the card and the window are one thing, and the run around the
 * day is the product's own slack rather than a claim about the crop. Here there
 * is no curated claim at all, so the product's own slack is all there is.
 *
 * @param family - Which of the two sowings is being asked for.
 * @returns The run, in days.
 */
function runDays(family: SowingFamily): number {
  return WINDOW_BOUNDS_BY_FAMILY[family].maxHours / HOURS_PER_DAY;
}

/**
 * The days an insisted sowing is offered over, or null where none is.
 *
 * Null on the three cases that are not an insistence and must keep the
 * behaviour they already had: a planting chosen while a window was still open,
 * which the ordinary rules speak for; a planting whose chosen day the pass has
 * not reached; and a run that has itself run out, which is a card the gardener
 * was offered and did not take.
 *
 * @param planting - The planting, which carries the day it was chosen.
 * @param family - Which of the two sowings is being asked for.
 * @param shutOn - The last day the crop's own final window here was open.
 * @param at - The instant the pass is planning at.
 * @returns The two dates, or null.
 */
function insistedSowing(
  planting: Planting,
  family: SowingFamily,
  shutOn: Date,
  at: Date,
): InsistedSowing | null {
  const opens = parseIsoDate(planting.stage_entered_on);
  // Chosen after the door shut, and chosen already. A day the pass has not
  // reached yet is a planting nobody has made, so there is no insistence to
  // honour and the ordinary answer stands.
  if (opens.getTime() <= shutOn.getTime() || opens.getTime() > at.getTime()) return null;
  const closes = addDays(opens, runDays(family));
  // The run is open for the whole of the day it closes on, which is what
  // `lastDayHasPassed` states once for every far end of a sowing window.
  return lastDayHasPassed(closes, at) ? null : { opens, closes };
}

/** Days per week, for counting the record's own lead time forward. */
const DAYS_PER_WEEK = 7;

/**
 * Whether every way of starting this crop here has run out.
 *
 * The plant list's own `Past its sowing window` and nothing else, read through
 * the one judgement that answers it, so the rule that honours the press and the
 * row that offered it cannot come to disagree about the same crop on the same
 * day.
 *
 * @param context - The generation context, which carries the pass's own day, the cell and the space.
 * @param item - The planting and the curated record behind it.
 * @returns True where the calendar has shut every route.
 */
function everyRouteIsShut(context: GenerationContext, item: ResolvedPlanting): boolean {
  const outlook = sowingOutlookFor(
    item.crop,
    context.climate,
    passDay(context),
    context.space.exposure,
  );
  return outlook.kind === 'shut';
}

/**
 * The outdoor sowing a gardener insisted on, as the window that offers it.
 *
 * Null in every ordinary case, so every rule that reads it is unchanged for a
 * planting chosen while a window was open.
 *
 * `lateAnchored` is false because the safety asymmetry is a spring anchor and
 * nothing about this date was moved by it, which is the same answer the late
 * window gives for the same reason.
 *
 * @param context - The generation context, which carries the pass's own day, the cell and the space.
 * @param item - The planting and the curated record behind it.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The window, or null where the gardener insisted on nothing.
 */
export function insistedSowWindow(
  context: GenerationContext,
  item: ResolvedPlanting,
  weeks: CuratedRange,
): SowWindow | null {
  if (!everyRouteIsShut(context, item)) return null;
  const last = lastOutdoorSowingWindow(
    item.crop,
    context.climate,
    passDay(context).getUTCFullYear(),
    weeks,
  );
  const run = insistedSowing(item.planting, 'sow.direct', last.closes, passDay(context));
  return run === null
    ? null
    : { ...run, lateAnchored: false, dating: 'chosen_after_the_window_shut' };
}

/**
 * The sowing under cover a gardener insisted on, as the window that offers it.
 *
 * Here as well as outdoors because a space with no final position in it has no
 * direct sowing to fall back on: a windowsill tray never reaches `ruleSowDirect`
 * at all, so without this the escape route would work outdoors and not indoors.
 *
 * **The day the plants go out is counted from the sowing rather than kept**, and
 * that is the one figure this shape moves. The stated window's own planting-out
 * date is behind the gardener, so the card's "these go outside in about N weeks"
 * would read as a date already past. The lead time is the record's own, so the
 * card still states a curated figure and nothing here is invented.
 *
 * @param context - The generation context, which carries the pass's own day, the cell and the space.
 * @param item - The planting and the curated record behind it.
 * @returns The window, or null where the gardener insisted on nothing.
 */
export function insistedIndoorSowWindow(
  context: GenerationContext,
  item: ResolvedPlanting,
): IndoorSowWindow | null {
  if (!everyRouteIsShut(context, item)) return null;
  const stated = indoorSowWindow(item.crop, context.climate, passDay(context).getUTCFullYear());
  if (stated === null) return null;
  const run = insistedSowing(item.planting, 'sow.indoor', stated.closes, passDay(context));
  if (run === null) return null;
  return {
    ...run,
    plantOut: addDays(run.opens, Math.round(stated.leadWeeks * DAYS_PER_WEEK)),
    leadWeeks: stated.leadWeeks,
  };
}
