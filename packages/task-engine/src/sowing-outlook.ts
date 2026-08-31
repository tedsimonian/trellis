import {
  canHoldAFinalPosition,
  lastDayHasPassed,
  type ClimateCell,
  type Exposure,
} from '@trellis/domain';
import type { CropRecord } from '@trellis/crop-schema/pure';

import { silencingField } from './confidence.js';
import { indoorSowWindow, outdoorSowWindows } from './dates.js';
import { reachesTheGround } from './planting-out.js';
import { SOW_INDOOR_FIELDS, sowDirectFields } from './sowing-confidence.js';

/**
 * Whether the product could start this crop here today, and why it could not.
 *
 * **One judgement, and every reader of it reads the same one.** The generator
 * dates its sowing windows in `dates.ts` and cites its curated fields from
 * `sowing-confidence.ts`; this composes those two into the answer onboarding
 * needs before it offers a crop, so the crop shortlist and the rules that
 * release a sowing job cannot come to different conclusions about the same crop
 * on the same day.
 *
 * Four separate faults have now walked in through exactly that gap. The first
 * three looked identical to the gardener: the crop is picked, no sowing job is
 * ever offered for it, and there is no Done to press. The fourth is that one
 * held up to a mirror, and it is the disagreement this seam exists to make
 * impossible: on one day of the year the plan sowed the crop and the shortlist
 * said there was nothing left to sow.
 *
 * The first was confidence. `validateCandidates` refuses a candidate citing a
 * field the record marks `field_confidence: low`, and until 20 August 2026 the
 * shortlist judged a crop on `sowing.late_sowing_habit` and the sowing window
 * instead. It offered seven of thirty-five curated crops on the strength of
 * figures the validator would then refuse to build any job from.
 *
 * The second was the calendar, and it is why this module exists rather than the
 * function that first closed the gap. The shortlist modelled the outdoor sowing
 * window and no indoor one at all, so a crop that is only ever raised under
 * cover was offered on days its one window had already shut. In the Minneapolis
 * climate kale was offered on every day of the year and can never be sown there
 * after 17 February.
 *
 * The third was the space, and it is why this takes an exposure. `ruleSowDirect`
 * takes a direct sowing only where the seed would go into its final position,
 * and the shortlist modelled no exposure at all, so a windowsill was counted
 * every direct sowing in the catalogue. Fourteen of the thirty-five curated
 * records state no other way of starting.
 *
 * The fourth was the time of day, and it is the one fault of the four that did
 * not come from this module modelling something the rules did not. Both sides
 * asked the same question and one of them held a real clock: a sowing window's
 * `closes` is the midnight that starts its own last day, so comparing an instant
 * against it threw that whole day away. The season replay steps at UTC midnight
 * and agreed with itself; the shortlist reads the phone's own clock, so on
 * 30 August 2027 it told a Minneapolis gardener there was nothing left to sow
 * while a garden created that same day was handed the radish sowing and picked
 * it fifteen days before the frost. `lastDayHasPassed` in `@trellis/domain` is
 * the one definition of when a day named as a deadline is over, and every reader
 * of a sowing window's far end now asks it.
 *
 * **A bed under glass is a final position, as of 20 August 2026.** The gate was
 * `exposure === 'outdoor'` when the fault above was closed, which was
 * `data/enums/propagation_method.yaml`'s own wording repeated back, and it left
 * a greenhouse in August offering five crops and able to build a sowing for
 * none of them. The enumeration has been widened, so a greenhouse is judged on
 * both ways of starting exactly as an outdoor bed is, and a dwelling is the one
 * exposure left with only the tray. `canHoldAFinalPosition` in `@trellis/domain`
 * is that line, and the rule and this module both read it rather than each
 * restating it.
 */

/** What the product can still do about starting one crop in one place today. */
export type SowingOutlook =
  /**
   * A sowing is still ahead, or the record states none for a calendar to shut.
   *
   * Still ahead rather than open today: `opens` below is which of the two it
   * is, and `closes` beside it is the last day a sowing of this crop is taken
   * here at all this year. The two together are what the crop shortlist says
   * out loud, and the field's own note says why they are read off different
   * ways.
   *
   * A crop with no sowing at all is not a crop the product is silent about: a
   * bought plant is a beginning too, and what the year does to it is the
   * calendar's to say rather than this module's.
   */
  | {
      readonly kind: 'available';
      /**
       * The day the earliest sowing still ahead opens, or null where one is
       * open today.
       *
       * **Available never meant sowable today and now it says which it is.**
       * A crop can be available on 1 March and have nothing sown until the
       * middle of August: basil in Seville is exactly that, its spring window
       * shuts on 10 February and its late one, counted back from the autumn
       * frost, opens on 14 August. The shortlist offered it first, said nothing
       * about the date, and a gardener who ticked three crops grew two. Finding
       * 5 of the fifth walkthrough measured it and the captain settled it on
       * 20 August 2026: say the date on the row, and do not narrow the offer.
       *
       * It is the same day `sowDirectHold` names in the held reason the same
       * gardener reads later, because both read `SowWindow.opens` off the same
       * dated window. Deriving it a second time anywhere else is how the two
       * would come to disagree about one crop on one day.
       *
       * Null on a crop whose record states no sowing at all, for the reason the
       * variant's own note gives: a bought plant is a beginning, and the
       * calendar has nothing to say about it here.
       */
      readonly opens: Date | null;
      /**
       * The last day a sowing of this crop is taken here this year, or null on a
       * crop that states none.
       *
       * **The near end alone is half a window, and on two crops it is the half
       * that says nothing.** `opens` was the whole of what this variant carried
       * until 21 August 2026, on the reading that a window is a fortnight or
       * more wide so its far end is a season rather than a fact. Cantaloupe and
       * watermelon in Minneapolis break that reading: both are `very_tender`, so
       * the safety anchor holds their opening to the ninth-in-ten frost on
       * 3 May, and both state a curated band of nought to two weeks after the
       * average frost, which closes on 5 May. Three days, and neither record
       * states a late sowing to follow it. Finding 3 of MVP walkthrough 8
       * measured what that costs: `sow.direct` held on all 490 candidate days of
       * a 245 day walk and nothing said so.
       *
       * **The last of every way still ahead, and not the close of the way that
       * `opens` names.** They are the same date only on a crop with one way left,
       * which the melons are and basil is not: on 2 January in Minneapolis basil
       * opens under cover on 22 March, and reading that window's own far end
       * would say 5 April of a crop the product goes on sowing outdoors until
       * 3 July. Both dates would have been true of a window and the pair would
       * have been false about the year.
       *
       * Every date here is a `SowWindow`'s own, which is what the sowing rules
       * open and stop on, so a row and a held reason cannot name two different
       * days for one crop.
       *
       * Null exactly where the record states no sowing at all, which is the one
       * case `opens` is null for a reason other than a sowing being open today.
       * A reader wanting to tell those two apart reads this one.
       */
      readonly closes: Date | null;
    }
  /**
   * Every way still ahead this year is one a curated figure marked low.
   *
   * The product says nothing whatsoever about a crop in this state: it is not
   * offered, not on the list of what fits, and not on the list of what
   * struggles. Marking a figure low is a decision to stay silent about it rather
   * than a note in the margin, and every sentence the plant list could write
   * would be about the place or the year, while this is about neither. It would
   * say "past its sowing window" of a crop whose window is open.
   */
  | { readonly kind: 'silenced' }
  /**
   * Every way of starting this crop here has run out of year.
   *
   * The gardener is told so in the calendar's own words, which are the plant
   * list's to choose rather than this module's: which of the two things the
   * calendar can say is true depends on the crop's own `late_sowing_habit`.
   */
  | {
      readonly kind: 'shut';
      /** The last day the product would have taken a sowing of this crop. */
      readonly on: Date;
    }
  /**
   * The record states a sowing, and this space can take none of them.
   *
   * A fact about the place rather than about the year, so it reads the same in
   * March as it does in August and the plant list draws it beside the container
   * and the sun rather than beside the calendar. Only one of the ways a record
   * can state is gated on where the space is: `direct_sow` is seed into its
   * final position, and a dwelling holds none. So a record that states nothing
   * but a direct sowing has no way onto a windowsill at all.
   *
   * **A greenhouse stopped answering this on 20 August 2026**, when the
   * enumeration widened to say that a bed under glass is a final position too.
   * The name is still right for what is left: the crop has to go outside, or at
   * least under a roof with ground under it, and this is the answer for a
   * dwelling. It is not dead. Every curated record that states nothing but a
   * direct sowing also answers `indoor_viable: 'no'`, which the shortlist
   * refuses one row earlier; the crop this speaks for is the one the
   * enumeration reserves `indoor_viable: 'yes'` for, a microgreen or a chive
   * sown on a sill and never moved.
   */
  | { readonly kind: 'needs_outdoors' }
  /**
   * The only ways this space could take raise the plant under cover, and the
   * product could never carry it from there into the ground.
   *
   * A fact about the record and the roof together, so it reads the same on every
   * day of the year and the plant list draws it beside the container and the sun
   * rather than beside the calendar. Sowing under cover is a promise to plant
   * out, said in the card's own words, and a promise the product cannot keep is
   * worse than an offer it never made: finding 3 of MVP walkthrough 7 is a sweet
   * pepper sown on 1 March that produced nothing at all after 30 March.
   *
   * **It gets a sentence rather than the silence a low figure usually buys.**
   * The two are different states and the plant list draws them differently. A
   * crop `silenced` is one the product may have something true to say about next
   * month, because a window shuts and another opens; this one reads the same in
   * March and in August, and a gardener who went looking for peppers deserves to
   * be told rather than to find the row missing.
   */
  | { readonly kind: 'never_reaches_the_ground' };

/**
 * Why one way of starting a crop here is not one the product could plan.
 *
 * Named rather than left as a filter, because two readers want two different
 * things from the same judgement. `sowingOutlookFor` wants to know whether
 * anything is left, and drops a blocked way exactly as it always did; the route
 * question in `starting.ts` wants to say out loud that a gardener cannot raise
 * this crop under cover here and why, because a route missing from a list of
 * three says nothing at all.
 *
 * **The order they are applied in is the order `sowingOutlookFor` used to
 * filter in**, and moving it changes that function's answer. The space is asked
 * first, then whether the plants could reach the ground, and a curated figure
 * marked low is read last: a way the space cannot take is `needs_outdoors`
 * whether or not a figure behind it was also marked low.
 */
export type WayBlocked =
  /**
   * The seed would go straight into a place that holds no final position.
   *
   * A dwelling, which has no ground in it. `canHoldAFinalPosition` is the one
   * definition and both this and `ruleSowDirect` read it.
   */
  | 'no_final_position_here'
  /**
   * The plants would be raised under cover and the product has no curated route
   * from the tray into the ground here.
   *
   * `reachesTheGround` is that judgement, and it moves with the roof: a record
   * marking its hardening-off period low can still be planted out under glass.
   */
  | 'never_reaches_the_ground'
  /**
   * A curated figure this way rests on is marked low, so the record has asked
   * the product to stay silent about it.
   */
  | 'figures_are_missing';

/** One way of starting this crop here this year, and what became of it. */
export interface SowingWay {
  /** The first day it is open. */
  readonly opens: Date;
  /** The last day it is open. */
  readonly closes: Date;
  /** Why the product could not plan it, or null where it could. */
  readonly blocked: WayBlocked | null;
  /**
   * True where the seed starts in a tray rather than in its final position.
   *
   * The one thing about a way that the space can veto, which is why it is
   * carried on the way rather than worked out again from the record. Sowing
   * under cover is a tray on a bench and `ruleSowIndoor` gates it on nothing
   * about the space; a direct sowing is the bed itself, and `ruleSowDirect`
   * takes it only where the space and the container are a final position.
   */
  readonly underCover: boolean;
}

/**
 * Every outdoor sowing this crop's record states, window by window.
 *
 * **Window by window and not crop by crop**, because the two outdoor windows
 * rest on different curated figures. Only a sowing counted back from the frost
 * cites `late_sowing_habit` and `days_to_maturity`, so a record marking either
 * one low has a real curated band in spring and a silent window in August.
 * Judging the crop once for the year would either hide it in April or offer it
 * in August, and August is the month a gardener setting a garden up has only the
 * late window in.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns One way per window, or none where the record sows nothing outdoors.
 */
function outdoorWays(crop: CropRecord, climate: ClimateCell, year: number): readonly SowingWay[] {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined || !crop.sowing.propagation_methods.includes('direct_sow')) return [];
  return outdoorSowWindows(crop, climate, year, weeks).map((window) => ({
    opens: window.opens,
    closes: window.closes,
    blocked:
      silencingField(crop, sowDirectFields(crop, window)) === null ? null : 'figures_are_missing',
    underCover: false,
  }));
}

/**
 * The one sowing under cover this crop's record states, or none.
 *
 * One rather than a list, because sowing under cover is counted back from the
 * day the plants go out and there is one such day a year. It is also the way the
 * shortlist had no model of at all until this module existed, which is what left
 * five crops on a list nothing could be sown from.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param year - The season being planned.
 * @returns The way, or null where the record does not raise this crop under cover.
 */
function indoorWay(crop: CropRecord, climate: ClimateCell, year: number): SowingWay | null {
  if (!crop.sowing.propagation_methods.includes('sow_indoor_transplant')) return null;
  const window = indoorSowWindow(crop, climate, year);
  if (window === null) return null;
  return {
    opens: window.opens,
    closes: window.closes,
    blocked: silencingField(crop, SOW_INDOOR_FIELDS) === null ? null : 'figures_are_missing',
    underCover: true,
  };
}

/**
 * What this space does to one way the record states, or null where nothing.
 *
 * The whole of what an exposure decides, and it decides it in one place. A tray
 * under cover is a tray wherever the space is, so `ruleSowIndoor` gates on
 * nothing about the space at all; seed into its final position needs a place to
 * be final, which an open bed and a bed under glass both are and a dwelling is
 * not. A tray is then only worth raising where the plants could reach the
 * ground afterwards, because sowing under cover is a promise to plant out.
 *
 * **The exposure is the whole of what this can ask.** `ruleSowDirect` asks a
 * second question about the container the seed would go into, because a
 * windowsill tray is not a final position anywhere. This is not given a
 * container to ask it of, and it does not need one: onboarding offers a
 * windowsill tray to an indoor space alone, so no space a gardener can build
 * through the flow can make the two answers differ.
 *
 * @param crop - The curated record.
 * @param way - One way the record states.
 * @param exposure - What the space is exposed to.
 * @returns The way's block, or null where the space takes it.
 */
function blockedHere(crop: CropRecord, way: SowingWay, exposure: Exposure): WayBlocked | null {
  if (!way.underCover) return canHoldAFinalPosition(exposure) ? null : 'no_final_position_here';
  return reachesTheGround(crop, exposure) ? null : 'never_reaches_the_ground';
}

/**
 * Every way this crop's record states of starting it here this year, with what
 * became of each.
 *
 * **The space is read before the record's own confidence**, which is the order
 * `sowingOutlookFor` filtered in before a way carried its reason, and moving it
 * would move that function's answer: a direct sowing into a dwelling is
 * `needs_outdoors` whether or not a figure behind it was also marked low.
 *
 * Exported because the route question in `starting.ts` names the ways a
 * gardener cannot take as well as the ones they can, and a second derivation of
 * which ways exist is exactly how the shortlist and the rules that release a
 * sowing job came to disagree about one crop three times running.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param at - The day being asked about, whose year the windows are dated in.
 * @param exposure - What the space the crop would go into is exposed to.
 * @returns One entry per way the record states, in no particular order.
 */
export function sowingWaysFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): readonly SowingWay[] {
  const year = at.getUTCFullYear();
  const indoor = indoorWay(crop, climate, year);
  const stated =
    indoor === null
      ? outdoorWays(crop, climate, year)
      : [...outdoorWays(crop, climate, year), indoor];
  return stated.map((way) => {
    const here = blockedHere(crop, way, exposure);
    return here === null ? way : { ...way, blocked: here };
  });
}

/** The last of these ways to close, or null where there are none. */
function latestOf(ways: readonly SowingWay[]): SowingWay | null {
  let latest: SowingWay | null = null;
  for (const way of ways) {
    if (latest === null || way.closes.getTime() > latest.closes.getTime()) latest = way;
  }
  return latest;
}

/** The first day any of these ways opens, or null where there are none. */
function earliestOpening(ways: readonly SowingWay[]): Date | null {
  const days = ways.map((way) => way.opens.getTime());
  return days.length === 0 ? null : new Date(Math.min(...days));
}

/**
 * The last day a sowing of any of these ways would still be taken.
 *
 * The last of them to close rather than the close of the first to open, which is
 * the whole of what makes the pair a statement about the year rather than about
 * one window. The field's own note says why.
 *
 * @param ways - The ways still ahead that a curated figure has not silenced.
 * @returns The day, or null where there are none.
 */
function lastDayTaken(ways: readonly SowingWay[]): Date | null {
  const last = latestOf(ways);
  return last === null ? null : last.closes;
}

/**
 * The answer while some way of starting this crop is still ahead of today.
 *
 * **Any way, and not every way.** Sunflower marks its outdoor offset low, so no
 * direct sowing of it can ever be built, and the same record raises it under
 * cover on figures nothing objects to. Refusing it in March would take a whole
 * crop off the list the product can deliver in full. Once the window under cover
 * has closed, though, the only ways left ahead of the gardener are the two the
 * record asked for silence about, and the crop goes.
 *
 * **Ahead is not the same as open, and the date is the difference.** A way whose
 * closing date has not passed may not have opened either, which is the whole of
 * finding 5. So the earliest real way ahead names its opening day, and only a
 * way that has already opened answers with nothing to say.
 *
 * **The two dates are read off different ways and that is the point.** The
 * earliest real way names the day the gardener is waiting for, and the last of
 * them to close names the day after which nothing of this crop goes in at all.
 * `closes` on the variant says why reading one way for both would be false.
 *
 * @param ahead - The ways whose closing date has not passed.
 * @param at - The day being asked about.
 * @returns Available where one of them is real, silent where none is.
 */
function whileSomethingIsAhead(ahead: readonly SowingWay[], at: Date): SowingOutlook {
  const real = ahead.filter((way) => way.blocked === null);
  const opens = earliestOpening(real);
  if (opens === null) return { kind: 'silenced' };
  return {
    kind: 'available',
    opens: opens.getTime() > at.getTime() ? opens : null,
    closes: lastDayTaken(real),
  };
}

/**
 * What the product can still do about starting this crop here, on this day.
 *
 * **The year running out and a figure marked low are two different silences and
 * the plant list draws them differently**, so this separates them rather than
 * answering yes or no. A crop the calendar has run past gets a row and a
 * sentence naming the date; a crop a curated figure silenced gets no row at all,
 * because nothing the plant list can say about a place or a year would be true
 * of it.
 *
 * **Once every way has shut, the judgement falls back to the ways that were ever
 * real.** "Too late to start this year" promises the same crop is real in March,
 * so it may only be said of a crop some month of the year has a sowing for. A
 * crop whose every window is silenced stays silent all the way through the
 * winter; a crop with one honest window gets the calendar's sentence once that
 * window has passed.
 *
 * **The space is asked before the year is.** A record that states a sowing this
 * space can take none of is not a crop the calendar has anything to say about:
 * it reads the same on every day of every year, so it is answered once and never
 * dated. That is the third fault this module has closed and the module doc names
 * it in full.
 *
 * @param crop - The curated record.
 * @param climate - The cell being planned against, guard already applied.
 * @param at - The day being asked about.
 * @param exposure - What the space the crop would go into is exposed to.
 * @returns Whether a sowing is open, silent, out of year, or out of this space.
 */
export function sowingOutlookFor(
  crop: CropRecord,
  climate: ClimateCell,
  at: Date,
  exposure: Exposure,
): SowingOutlook {
  const stated = sowingWaysFor(crop, climate, at, exposure);
  if (stated.length === 0) return { kind: 'available', opens: null, closes: null };

  const here = stated.filter((way) => way.blocked !== 'no_final_position_here');
  if (here.length === 0) return { kind: 'needs_outdoors' };

  const ways = here.filter((way) => way.blocked !== 'never_reaches_the_ground');
  if (ways.length === 0) return { kind: 'never_reaches_the_ground' };

  const ahead = ways.filter((way) => !lastDayHasPassed(way.closes, at));
  if (ahead.length > 0) return whileSomethingIsAhead(ahead, at);

  const last = latestOf(ways.filter((way) => way.blocked === null));
  return last === null ? { kind: 'silenced' } : { kind: 'shut', on: last.closes };
}
