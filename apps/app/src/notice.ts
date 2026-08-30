import type { Away } from './day/away';
import type { ComingBack } from './garden/coming-back';
import type { RestOffer } from './garden/offer-to-rest';
import type { WireReplan, WireReplanAdded } from './generated/seeded-season';

/**
 * The quiet strip at the top of the day, and everything it can say.
 *
 * Nine states, and none of them is an error. Each one states what is true, says
 * when it was true, and gets out of the way. The word error never appears and
 * neither does a code: the agent is the one that knows what it is doing, so a
 * failure is its problem to report and to fix.
 *
 * Here rather than beside the Tasks screen because both tabs draw them. The day
 * and the diary are two readings of the same season, so a stale season is stale
 * on both and an unreachable network is unreachable on both, and two copies of
 * this rule would eventually disagree about which.
 */

/** Which of the nine applies. */
export type Notice =
  /**
   * A garden the app has never had a forecast for at all.
   *
   * The ninth, published on `scenario-add-space.html` on 30 August 2026, and the
   * one weather band that names no day: a place the source publishes nothing for
   * has no day the app last knew something, which is exactly why neither of the
   * two bands under it could be said. It carries no payload for that reason,
   * because there is no date to state.
   *
   * Above both of those in the order below rather than beside them, because both
   * of them name that missing day. The card gives it the hue staleness takes and
   * the mark being offline takes: no two bands share both, and this one asks to
   * be read for the same reason staleness does.
   */
  | { readonly kind: 'neverKnown' }
  | { readonly kind: 'offline'; readonly lastKnown: string }
  | { readonly kind: 'stale'; readonly lastKnown: string }
  | { readonly kind: 'failed' }
  /**
   * An answer the record would not take.
   *
   * The one state with no action under it, because there is nothing to press:
   * the lattice refused the change and it will refuse it again. The job is named
   * so the gardener knows which answer did not stand rather than being told that
   * something somewhere did not.
   */
  | { readonly kind: 'refused'; readonly job: string }
  /**
   * The plan was rebuilt under the gardener, and work already promised moved.
   *
   * The one state that is a consequence rather than a condition. Adding a space
   * re-plans from today across every space under the one shared weekly budget,
   * which the captain settled on 12 August 2026, and the same decision requires
   * the gardener be told rather than have their plan quietly rewritten.
   *
   * It carries the count because `voice-rules.html` asks for a number rather
   * than an adjective, and it is stated on the first day the day screen is
   * opened after the rebuild and on no other: by the morning after that, the
   * plan is simply the plan.
   *
   * It carries what was added as well, because adding a plant rebuilds the plan
   * for the same reason and says the same sentence with one word moved. The
   * captain made that word a counted slot on 17 August 2026 rather than have a
   * second sentence written for plants.
   */
  | {
      readonly kind: 'replanned';
      readonly movedJobs: number;
      readonly added: WireReplanAdded;
    }
  /**
   * The gardener has been away, and this is the morning they came back.
   *
   * The sixth, and the one the design system had written and never drawn.
   * `scenario-coming-back.html` puts it here: it belongs to the first surface
   * after the session opens, which is the day, because that is the only surface
   * that has both the garden and the clock.
   *
   * It is a band on this strip rather than a second band beside it, because the
   * design system draws one strip and because the shape it keeps is the
   * plan-moved line's: said on one morning, standing for the whole of it, and
   * gone by itself the next. What it says is `day/away.ts`'s, which takes the
   * garden and answers one of three shapes.
   */
  | { readonly kind: 'away'; readonly away: Away }
  /**
   * The product offering to rest a bed nobody has answered anything about.
   *
   * The seventh, and the one band on this strip that opens a screen.
   * `scenario-offer-to-pause.html` puts it here rather than on a card: "The
   * day's cards are the gardening, and the cap on them is a promise about how
   * much the product asks of somebody in one morning. This is a question about
   * the product's own behaviour, so it goes where the plan-moved line, the
   * offline line and the stale-forecast line already go, above the day's work
   * and outside its count."
   *
   * It is never a notification, for the reason the same card gives: sending a
   * push about a bed somebody has been ignoring for a month is the product
   * interrupting a person to point out something they did not do.
   */
  | { readonly kind: 'offer'; readonly offer: RestOffer }
  /**
   * The product asking what a gardener came back to, before it plans anything.
   *
   * The eighth, and the second band on this strip that opens a screen. The
   * captain asked for it on 25 August 2026: an unpause is its own moment with its
   * own questions, and the plan is rebuilt from the answers rather than from
   * where it was when the gardener left.
   *
   * It is the other end of `rested_while_away_on`. That one date says the product
   * rested the bed and says the question is still owed, so this band is drawn
   * from the garden itself and needs nothing stored beside it: every answer clears
   * the mark, and a gardener who never answers is asked again rather than having
   * the product decide a second time.
   *
   * An extension, like every word on it. `garden-paused-space.html` draws a bed at
   * rest and `scenario-offer-to-pause.html` draws the product asking to rest one,
   * and neither draws it being picked back up;
   * `docs/design-requests/2026-08-25-resting-one-thing-in-a-bed.md` stages the lot.
   */
  | { readonly kind: 'comingBack'; readonly comingBack: ComingBack };

/** Whether the app could reach anything the last time it tried. */
export type Reachability = 'reachable' | 'unreachable' | 'unknown';

/** Everything a notice is decided from. */
export interface NoticeInput {
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /**
   * The most recent day the season actually knows the weather for, or null.
   *
   * Null is a season that has never had a forecast reach the phone for the day
   * being shown, which is what a place the source publishes nothing for looks
   * like. It is its own band rather than an absence; see `freshnessNotice`.
   */
  readonly lastKnown: string | null;
  readonly reachability: Reachability;
  /** True when something the gardener asked for could not be saved. */
  readonly saveFailed: boolean;
  /**
   * The headline of a job whose answer the record refused, or null.
   *
   * The most recent one, because a refusal is rare and two at once would be a
   * screen full of the product explaining itself.
   */
  readonly refusedJob: string | null;
  /**
   * What the last rebuild of the plan moved, or null where it never happened.
   *
   * The day the line was said as well as the count, because the sentence stands
   * for that one day. Comparing that date against today here rather than
   * clearing a stored flag is what keeps this module pure and what makes the
   * notice go away on its own.
   */
  readonly replan: WireReplan | null;
  /**
   * How long the gardener has been away, or null where there is nothing to say.
   *
   * Decided in `day/away.ts` from the garden and the record of the last visit,
   * and passed in rather than derived here, because this module holds no season
   * and the diary has no absence to report: the sentence is the day's alone.
   */
  readonly away: Away | null;
  /**
   * The bed the product is offering to rest, or null where it is offering none.
   *
   * Decided in `garden/offer-to-rest.ts` from the days the plan handed each bed
   * work, the answer log and two dates on the space, and passed in for the
   * reason the absence is: this module holds no garden.
   */
  readonly offer: RestOffer | null;
  /**
   * The bed the product rested while the gardener was away, or null where it
   * rested none it has not since been answered about.
   *
   * Decided in `garden/coming-back.ts` off one date on each space, and passed in
   * for the reason the offer is: this module holds no garden.
   */
  readonly comingBack: ComingBack | null;
}

/**
 * Which notice applies, in the order they outrank each other.
 *
 * A refusal first, because it is the only one that is already final: the answer
 * the gardener gave is not the answer the record holds, and no amount of waiting
 * or retrying changes that. Then a failed save, which is the only one they can
 * act on. Then the absence, because it is said on one morning of a season and it
 * is what somebody who has been away is actually worried about; the two under
 * it are said again tomorrow and this one is not, and a gardener back from a
 * fortnight away always has a stale forecast, so ranking it under one would
 * mean it was never drawn at all. Then the question about a bed the product
 * rested while they were away, because it is the one band that stands until it
 * is answered rather than expiring: it can afford to wait a morning for the
 * welcome above it, and everything under it cannot, since each of those is said
 * on one morning and then spent. Then the offer to rest a bed, on the same
 * argument one rung further down: it is said on one morning and, if it is
 * ignored, not again for another four whole weeks, so a band that is said again
 * tomorrow must not be able to take the one morning it has. Then a rebuilt plan,
 * because it is the only
 * other one the gardener has never been told and the only other one that goes
 * away on its own. Then the garden the app has never had weather for, which is
 * above both bands under it because each of those names the day the app last
 * knew something and this garden has none. Then no signal, because it explains
 * the staleness underneath it. Staleness last, and it is said out loud rather
 * than left to be inferred: a frost warning silently resting on an old forecast
 * is the worst failure in the product.
 *
 * @param input - The day, the season's reach, the network, the save, the record
 *        and the last rebuild.
 * @returns The notice, or null when there is nothing to say.
 */
export function noticeFor(input: NoticeInput): Notice | null {
  if (input.refusedJob !== null) return { kind: 'refused', job: input.refusedJob };
  if (input.saveFailed) return { kind: 'failed' };
  const away = input.away;
  if (away !== null) return { kind: 'away', away };
  const comingBack = input.comingBack;
  if (comingBack !== null) return { kind: 'comingBack', comingBack };
  const offer = input.offer;
  if (offer !== null) return { kind: 'offer', offer };
  return replanNotice(input) ?? freshnessNotice(input);
}

/**
 * What a rebuild of the plan has to say, on the first day it is seen.
 *
 * Nothing where nothing moved: a plan rebuilt into exactly the shape it already
 * had gives the gardener nothing to be told, and saying so anyway would be the
 * product narrating its own arithmetic.
 *
 * Nothing either once the day the line was said has passed, which is the whole
 * of the rest of the rule. Deciding it and recording it are two halves of one
 * thing: this half answers whether the line is still owed, and the day screen
 * writes the date down the first time it draws what this answers with. See
 * `day/use-plan-moved.ts`.
 */
function replanNotice(input: NoticeInput): Notice | null {
  const replan = input.replan;
  // A plan with no rebuild behind it and a rebuild that moved nothing are the
  // same answer: say nothing.
  if (replan === null || replan.movedJobs === 0) return null;
  return stillOwed(replan, input.today)
    ? { kind: 'replanned', movedJobs: replan.movedJobs, added: replan.added }
    : null;
}

/**
 * Whether the line about a rebuild is still the gardener's to be told.
 *
 * Never said is owed, and said today is still standing, because the line stands
 * for the whole of the day it was first drawn on. Said on any earlier day is
 * spent: a rebuild that has been reported cannot report itself again, which is
 * `scenario-add-space.html`'s own wording.
 *
 * @param replan - The last rebuild, and the day its line was said.
 * @param today - Today, as the phone's own calendar states it.
 * @returns Whether the line is drawn.
 */
function stillOwed(replan: WireReplan, today: string): boolean {
  return replan.saidOn === null || replan.saidOn === today;
}

/**
 * What the app has to say about how fresh what it is drawing is.
 *
 * A garden the app has never had weather for is asked about first, which is the
 * rank the design system publishes and is the same reading the two bands under
 * it force anyway: each of those names the day the app last knew something, and
 * this garden has no such day, so neither of them can be said at all. It was
 * asked first while the case was still silent, so nothing about the order moved
 * when the sentence arrived.
 *
 * That case is a place the source publishes nothing for, and it is not a garden
 * whose weather has run out: a season carrying rows that all sit behind today
 * still has a day to name, so `lastForecastDateBy` answers with the last of them
 * and the stale band is drawn instead.
 */
function freshnessNotice(input: NoticeInput): Notice | null {
  const lastKnown = input.lastKnown;
  if (lastKnown === null) return { kind: 'neverKnown' };
  if (input.reachability === 'unreachable') return { kind: 'offline', lastKnown };
  return lastKnown === input.today ? null : { kind: 'stale', lastKnown };
}
