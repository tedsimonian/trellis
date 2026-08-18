import type { WireReplan, WireReplanAdded } from './generated/seeded-season';

/**
 * The quiet strip at the top of the day, and everything it can say.
 *
 * Five states, and none of them is an error. Each one states what is true, says
 * when it was true, and gets out of the way. The word error never appears and
 * neither does a code: the agent is the one that knows what it is doing, so a
 * failure is its problem to report and to fix.
 *
 * Here rather than beside the Tasks screen because both tabs draw them. The day
 * and the diary are two readings of the same season, so a stale season is stale
 * on both and an unreachable network is unreachable on both, and two copies of
 * this rule would eventually disagree about which.
 */

/** Which of the five applies. */
export type Notice =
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
   * than an adjective, and it is stated on the day the rebuild happened and not
   * after: by the next morning the plan is simply the plan.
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
    };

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
   * like. See the constant below for why that draws no band today.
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
   * The date as well as the count, because the sentence is only true on the day
   * it is about. Comparing it against today here rather than clearing a stored
   * flag is what keeps this module pure and what makes the notice go away on
   * its own.
   */
  readonly replan: WireReplan | null;
}

/**
 * Which notice applies, in the order they outrank each other.
 *
 * A refusal first, because it is the only one that is already final: the answer
 * the gardener gave is not the answer the record holds, and no amount of waiting
 * or retrying changes that. Then a failed save, which is the only one they can
 * act on. Then a rebuilt plan, because it is the only one the gardener has never
 * been told and the only one that is gone by tomorrow, and because a plan
 * rebuilt today is as fresh as the two below it could ask for. Then no signal,
 * because it explains the staleness underneath it. Staleness last, and it is
 * said out loud rather than left to be inferred: a frost warning silently
 * resting on an old forecast is the worst failure in the product.
 *
 * @param input - The day, the season's reach, the network, the save, the record
 *        and the last rebuild.
 * @returns The notice, or null when there is nothing to say.
 */
export function noticeFor(input: NoticeInput): Notice | null {
  if (input.refusedJob !== null) return { kind: 'refused', job: input.refusedJob };
  if (input.saveFailed) return { kind: 'failed' };
  return replanNotice(input) ?? freshnessNotice(input);
}

/**
 * What a rebuild of the plan has to say, on the day it happened.
 *
 * Nothing where nothing moved: a plan rebuilt into exactly the shape it already
 * had gives the gardener nothing to be told, and saying so anyway would be the
 * product narrating its own arithmetic.
 */
function replanNotice(input: NoticeInput): Notice | null {
  const replan = input.replan;
  // The day it happened and nothing moved are the same answer: say nothing. A
  // plan with no rebuild behind it reads as neither, which is the null case.
  if (replan?.on !== input.today || replan.movedJobs === 0) return null;
  return { kind: 'replanned', movedJobs: replan.movedJobs, added: replan.added };
}

/**
 * A season the app knows no weather for at all, which neither band can state.
 *
 * Both weather bands name the day the app last knew something, and a season with
 * no forecast row reaching the day being shown has no such day. The design
 * system publishes five states for this strip on `scenario-add-space.html` and
 * not one of them is written for a garden the product has never had weather
 * for, so there is no sentence to draw and this app does not write one: the
 * words a gardener reads are the design system's.
 *
 * **Open with the captain, and deliberately silent until it is answered.**
 * Recorded here rather than left as arithmetic, because the silence used to be
 * an accident of measuring the forecast's last row against the day shown, and an
 * accident is not something a later reader can tell from a decision.
 */
const NO_WEATHER_HAS_ITS_OWN_SENTENCE_TO_BE_WRITTEN = null;

/** What the app has to say about how fresh what it is drawing is. */
function freshnessNotice(input: NoticeInput): Notice | null {
  const lastKnown = input.lastKnown;
  if (lastKnown === null) return NO_WEATHER_HAS_ITS_OWN_SENTENCE_TO_BE_WRITTEN;
  if (input.reachability === 'unreachable') return { kind: 'offline', lastKnown };
  return lastKnown === input.today ? null : { kind: 'stale', lastKnown };
}
