/**
 * What the app says when it is showing something it could not check.
 *
 * Three states, and none of them is an error. Each one states what is true, says
 * when it was true, and gets out of the way. The word error never appears and
 * neither does a code: the agent is the one that knows what it is doing, so a
 * failure is its problem to report and to fix.
 *
 * Here rather than beside the Tasks screen because both tabs draw them. The day
 * and the diary are two readings of the same season, so a stale season is stale
 * on both and an unreachable network is unreachable on both, and two copies of
 * this rule would eventually disagree about which.
 */

/** Which of the four applies. */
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
  | { readonly kind: 'refused'; readonly job: string };

/** Whether the app could reach anything the last time it tried. */
export type Reachability = 'reachable' | 'unreachable' | 'unknown';

/** Everything a notice is decided from. */
export interface NoticeInput {
  /** Today, as the phone's own calendar states it. */
  readonly today: string;
  /** The most recent day the season actually knows about. */
  readonly lastKnown: string;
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
}

/**
 * Which notice applies, in the order they outrank each other.
 *
 * A refusal first, because it is the only one that is already final: the answer
 * the gardener gave is not the answer the record holds, and no amount of waiting
 * or retrying changes that. Then a failed save, which is the only one they can
 * act on. Then no signal, because it explains the staleness underneath it.
 * Staleness last, and it is said out loud rather than left to be inferred: a
 * frost warning silently resting on an old forecast is the worst failure in the
 * product.
 *
 * @param input - The day, the season's reach, the network, the save and the record.
 * @returns The notice, or null when there is nothing to say.
 */
export function noticeFor(input: NoticeInput): Notice | null {
  if (input.refusedJob !== null) return { kind: 'refused', job: input.refusedJob };
  if (input.saveFailed) return { kind: 'failed' };
  if (input.reachability === 'unreachable') {
    return { kind: 'offline', lastKnown: input.lastKnown };
  }
  return input.lastKnown === input.today ? null : { kind: 'stale', lastKnown: input.lastKnown };
}
