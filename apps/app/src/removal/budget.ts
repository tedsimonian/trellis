import type { SignOutOutcome } from '../sign-out';

import type { EndSessionCall } from './write';

/**
 * How long an act is willing to wait, and the one call it has to wait out.
 *
 * Every other call a removal makes takes a signal, so the ceiling on it is a
 * cancellation: the request is abandoned and the round trip really stops. The
 * sign-out is the one that takes none, so the same figure is spent here on the
 * only thing left to bound, which is how long the act stands still for it.
 *
 * **Both sign-outs spend it, and only one of them is a removal.**
 * `post-removal.ts` spends it at the `RemovalSteps` seam and `navigation.tsx`
 * spends it on the call it hands the Account screen, because the two native
 * calls underneath are the same two and a control saying it is working with no
 * way off it is the same thing wherever it is drawn. So this module sits under
 * `removal/` and serves a path that is not one, which is a name that has
 * outgrown its directory rather than a rule about where the budget is spent.
 *
 * It is a module of its own rather than a few lines of `post-removal.ts` because
 * the bound has to be reachable without the Supabase client and Play Services
 * behind it: this file names no service, makes no call and imports nothing at
 * run time, which is the split `write.ts` and `sign-out.ts` already keep.
 */

/**
 * How long any one of a removal's calls may take before it is given up on.
 *
 * The same ten seconds every other write to this project is given, because each
 * of them is one round trip to a hosted service over the same phone connection.
 * It matters more here than anywhere else: the gardener is looking at a control
 * that says it is working, so a call with no ceiling is a screen they can never
 * leave.
 *
 * One figure for both kinds of ceiling. `post-removal.ts` hands it to
 * `AbortSignal.timeout` on every request that accepts a signal, and
 * `withinTheWaitBudget` below spends the same number on the one that does not.
 */
export const WRITE_TIMEOUT_MS = 10_000;

/**
 * What is written in the log where the wait on the sign-out ran out.
 *
 * A maintainer line rather than gardener prose, in the shape `UNKNOWN_REASON`
 * and `HANDSET_NOTE_NOT_SAID` already take: no code and no reason reaches a
 * surface, so neither spender of the budget ever draws it. It says what is still
 * open rather than what failed, because nothing has: the sign-out underneath is
 * still running and the session on this phone may yet end on its own.
 *
 * It is exported so a caller can tell this answer from a session that really
 * refused, which is a comparison against this constant rather than against a
 * second copy of the words.
 */
export const SIGN_OUT_NOT_ANSWERED =
  'The sign-out did not answer in the time this act waits, so the act finished without it.';

/**
 * Bounds how long a removal waits on the sign-out.
 *
 * **It is a bound on waiting and never a cancellation**, which is the whole
 * difference between this and the four `AbortSignal.timeout` ceilings beside it.
 * `performSignOut` is two native calls and neither takes a signal, so there is
 * nothing to abort; what is bounded is how long the act ahead of the gardener
 * stands still. Wrapping the pair at the `RemovalSteps` seam covers both of them
 * at once and leaves `sign-out.ts` and `write.ts` taking their calls as
 * arguments, which is this branch's own rule.
 *
 * **The sign-out underneath keeps running, and that is safe rather than merely
 * tolerable.** Where it lands afterwards the session really does end, so
 * `useSession` answers null, `Root` swaps to the sign-in screen in the ordinary
 * way, and the sentence that screen says is still the right one, because
 * `performSignOut` leaves it in front of its own session call rather than after
 * it. Nothing about the ordering established one round earlier moves for this.
 *
 * **A wait that ran out is an unfinished thing rather than a failure**, so it
 * comes back as `failed` on the sign-out's own outcome, which `letThisHandsetGo`
 * already reads as a reason to carry rather than as a reason to stop. By then
 * the purge has landed and the account has gone, so the act finishes exactly as
 * it does when the identity call is refused: the reason joins `deleteAccount`'s
 * `unfinished` list, `use-removal.ts` writes it to `apps/app/src/log.ts`, and
 * the confirmation releases rather than standing at *Deleting it...* over an
 * account that is not there.
 *
 * **The Account screen spends the same budget on the same pair**, wrapped where
 * `navigation.tsx` hands that screen its call, so a native call that wedges
 * releases the control there as well. What differs is only what a wait that ran
 * out costs: the removal's confirmation closes over an account that has gone,
 * and the Account screen gives its control back to a gardener who still has one,
 * where the next press is the honest retry.
 *
 * **What it cannot do is make the session end.** Where the sign-out never lands
 * at all the gardener is off the confirmation screen and this phone is still
 * holding a session whose account has gone. That is the cost of releasing them,
 * and it is a smaller one than a screen with no way off it.
 *
 * **Two further things follow from that, read on 4 September 2026.** The
 * deletion path lets this handset go once the purge has landed whatever the
 * sign-out answered, so a wait that ran out clears the gardener's own device
 * keys while the session is still held: the season goes with them, the account
 * behind that session answers no spaces, and setting up is drawn over a garden
 * that reads as empty until the access token runs out and the session goes with
 * it. And the two presses a released control allows can overlap, because the
 * budget gives the control back while the first sign-out is still in flight, so
 * both runs spend the one slot holding the sentence bound for the sign-in
 * screen and the later of them can take back a sentence the earlier still owes.
 *
 * @param endSession - The sign-out to wait on.
 * @returns The same call, answered by the budget where it has not answered
 *          itself. It is declared as a real promise rather than as
 *          `EndSessionCall`, because a screen taking its own call as a prop asks
 *          for one and the race here already builds one.
 */
export function withinTheWaitBudget(endSession: EndSessionCall): () => Promise<SignOutOutcome> {
  return async (): Promise<SignOutOutcome> => {
    let ranOut: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race<SignOutOutcome>([
        endSession(),
        new Promise<SignOutOutcome>((resolve) => {
          ranOut = setTimeout(() => {
            resolve({ kind: 'failed', message: SIGN_OUT_NOT_ANSWERED });
          }, WRITE_TIMEOUT_MS);
        }),
      ]);
    } finally {
      clearTimeout(ranOut);
    }
  };
}
