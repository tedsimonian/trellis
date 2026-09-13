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
 * **Three sign-outs spend it, and only one of them is a removal.**
 * `google-auth.ts` builds the bounded call once beside the unbounded one, and
 * `post-removal.ts`, `navigation.tsx` and `app.tsx` all take that one export,
 * because the two native calls underneath are the same two and a control saying
 * it is working with no way off it is the same thing wherever it is drawn. So
 * this module sits under `removal/` and serves two paths that are not one, which
 * is a name that has outgrown its directory rather than a rule about where the
 * budget is spent.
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
 * stands still. Wrapping the pair where the wiring builds it covers both of them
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
 * comes back as `failed` on the sign-out's own outcome, which
 * `handOverTheDeparture` already reads as a reason to carry rather than as a
 * reason to stop. By then the purge has landed and the account has gone, so the
 * act finishes exactly as it does when the identity call is refused: the reason
 * joins `deleteAccount`'s `unfinished` list, `use-removal.ts` writes it to
 * `apps/app/src/log.ts`, and the confirmation releases rather than standing at
 * *Deleting it...* over an account that is not there.
 *
 * **The Account screen and the garden that could not be read spend the same
 * budget on the same pair**, through that same bounded call, so a native call
 * that wedges releases the control on either of them as well. What differs is
 * only what a wait that ran out costs: the removal's confirmation closes over an
 * account that has gone, and the other two give the control back to a gardener
 * who still has one, where the next press is the honest retry. On the garden
 * that could not be read that release is the whole floor, because there is no
 * bar over that route to survive the wedge instead.
 *
 * **What it cannot do is make the session end.** Where the sign-out never lands
 * at all the gardener is off the confirmation screen and this phone is still
 * holding a session whose account has gone. That is the cost of releasing them,
 * and it is a smaller one than a screen with no way off it.
 *
 * **Two things followed from that and both are closed, on 5 September 2026.**
 * Neither was a fault in this bound; each was something underneath it that had
 * been written as though a released caller meant a finished call.
 *
 * The first was that the deletion path let this handset go once the purge had
 * landed whatever the sign-out answered, so a wait that ran out cleared the
 * gardener's own device keys while the session was still held: the season went
 * with them, the account behind that session answered no spaces, and setting up
 * was drawn over a garden that had just been deleted, until the access token ran
 * out and the session went with it. There is one owner of the departure now and
 * one rule, which is that nothing of the gardener's is let go of while the
 * session that reaches it is still held; `performSignOut` in `../sign-out.ts`
 * states it, and the gate is read where the session answers rather than where
 * this bound gave up, so this bound cannot reorder it.
 *
 * The second was that the two presses a released control allows can overlap,
 * because the budget gives the control back while the first sign-out is still in
 * flight, and both runs write into the one slot holding the sentence bound for
 * the sign-in screen. Matching by value could not tell them apart, so the later
 * run took back a sentence the earlier one still owed and the sign-in screen
 * drew nothing. `openLandingNote` in `../sign-in/landing-note.ts` mints a handle
 * per run instead, so a sentence can be taken back only by the run that left it.
 *
 * What is left open is the one thing a bound on waiting cannot close, which is
 * that a caller released here is a caller that will not hear what the sign-out
 * eventually said.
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
