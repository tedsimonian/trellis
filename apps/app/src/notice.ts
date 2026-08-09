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

/** Which of the three applies. */
export type Notice =
  | { readonly kind: 'offline'; readonly lastKnown: string }
  | { readonly kind: 'stale'; readonly lastKnown: string }
  | { readonly kind: 'failed' };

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
}

/**
 * Which notice applies, in the order they outrank each other.
 *
 * A failed save first, because it is the only one the gardener can act on. Then
 * no signal, because it explains the staleness underneath it. Staleness last,
 * and it is said out loud rather than left to be inferred: a frost warning
 * silently resting on an old forecast is the worst failure in the product.
 *
 * @param input - The day, the season's reach, the network and the save.
 * @returns The notice, or null when there is nothing to say.
 */
export function noticeFor(input: NoticeInput): Notice | null {
  if (input.saveFailed) return { kind: 'failed' };
  if (input.reachability === 'unreachable') {
    return { kind: 'offline', lastKnown: input.lastKnown };
  }
  return input.lastKnown === input.today ? null : { kind: 'stale', lastKnown: input.lastKnown };
}
