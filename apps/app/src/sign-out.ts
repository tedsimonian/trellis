import type { LandingNote } from './sign-in/landing-note';

/**
 * What ending a session did.
 *
 * Two answers, the same shape `SignInOutcome` has. There is no cancellation
 * here: nothing asks the gardener anything on the way out, so a sign-out either
 * finished or it did not. The one that finished can still carry a note, because
 * a sign-out is two acts and only the first of them decides the answer.
 */
export type SignOutOutcome =
  | {
      readonly kind: 'signed-out';
      /**
       * What is still not true, or null where everything worked.
       *
       * The gardener is signed out either way. This is the half that can fail on
       * its own after the session has already gone, and it is a note rather than
       * a failure for that reason. `component-sign-out.html` names the hole it
       * leaves: by the time there is something to say, the screen that would say
       * it has been replaced.
       *
       * The sentence itself is left on the way through rather than handed back
       * here, because it has to be waiting before the session ends. This is what
       * was left, for a caller that owns a precedence of its own and has to know
       * which sentence it outranked; `deleteAccount` in `removal/write.ts` is
       * the one such caller.
       */
      readonly note: string | null;
    }
  | { readonly kind: 'failed'; readonly message: string };

/**
 * Ends the Supabase session.
 *
 * Narrowed to the one call rather than taking the client, so the behaviour can
 * be driven in a test without a React Native runtime behind it. It resolves to
 * `{ error }` rather than throwing on a server-side refusal, which is the whole
 * reason the value has to be read.
 */
export type EndSessionCall = () => PromiseLike<{
  readonly error: { readonly message: string } | null;
}>;

/**
 * Clears the cached Google account.
 *
 * Its resolved value is never read: the native module reports failure by
 * throwing, and there is nothing else to learn from it.
 */
export type ForgetAccountCall = () => PromiseLike<unknown>;

/**
 * Clears everything this phone holds for the gardener who is leaving.
 *
 * Its resolved value is never read, and it is written not to reject: the rule in
 * `device-keys.ts` already swallows a store that refuses one key, because by the
 * time this runs there is no screen of theirs left to say it on.
 */
export type ForgetGardenerCall = () => PromiseLike<unknown>;

/**
 * What is said under the heading when the session call threw something that is
 * not an `Error`, and what the card's own failed drawing says.
 *
 * The sentence `component-sign-out.html` draws, which is two facts and no code:
 * what the agent could not do is the heading's job, and this says what is still
 * true. Reached only when something outside the client's contract is thrown, so
 * it names what is safe rather than guessing at a cause.
 */
export const STILL_SIGNED_IN = 'You are still signed in and nothing has changed. Try again.';

/**
 * What is said when clearing the Google account did not happen.
 *
 * Stated rather than taken from whatever was thrown, and that is the difference
 * from the session half. The gardener is signed out, so there is nothing here to
 * act on and a platform sentence would only be noise; the one thing worth saying
 * is which account this phone still holds.
 */
export const ACCOUNT_STILL_CACHED =
  'I signed you out, but Google still remembers this account on this phone.';

/**
 * @param error - Whatever was thrown.
 * @param fallback - What to say when it was not an error.
 * @returns Its message, or the fallback.
 */
function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/**
 * Clears the cached Google account, reporting rather than propagating failure.
 *
 * @param forgetAccount - How to clear it.
 * @returns The note to carry forward, or null where it worked.
 */
async function forgetAccountFailure(forgetAccount: ForgetAccountCall): Promise<string | null> {
  try {
    await forgetAccount();
    return null;
  } catch {
    return ACCOUNT_STILL_CACHED;
  }
}

/**
 * Ends the Supabase session, reporting rather than propagating failure.
 *
 * Both of the two ways it reports one are read here. Supabase resolves to
 * `{ error }` when the server refuses, and throws when it cannot be reached at
 * all.
 *
 * @param endSession - How to end it.
 * @returns Why the gardener is still signed in, or null where they are not.
 */
async function endSessionFailure(endSession: EndSessionCall): Promise<string | null> {
  try {
    const { error } = await endSession();
    return error === null ? null : error.message;
  } catch (error: unknown) {
    return messageOf(error, STILL_SIGNED_IN);
  }
}

/**
 * Ends the session, lets this handset go, and leaves the one sentence about it.
 *
 * **This is the one owner of those three acts, and the order below is the whole
 * of the rule.** It was two owners until 5 September 2026: this function let the
 * handset go where the session had really ended, and `deleteAccount` in
 * `removal/write.ts` let it go a second time, unconditionally, out of a `try`
 * block sitting beside the one that ended the session. Two siblings in sequence
 * are not an ordering, and the two rules they implied disagreed, so the deletion
 * path cleared the gardener's own keys while the session was still held. The
 * departure is handed over whole now, and this file states it once:
 *
 * 1. **Forget the cached Google account.** First, because what Google still
 *    remembers is only known once this call has answered, and step 2 needs to
 *    know it. It ran last, inside a `finally`, until 4 September 2026, which is
 *    the same argument said a different way: it already ran unconditionally, so
 *    putting it in front changes when it runs rather than whether it runs.
 * 2. **Leave the sentence, where step 1 had something to say.** Before step 3,
 *    because step 3 is what replaces the screen: `supabase.auth.signOut` tells
 *    its subscribers before it resolves, so by the time this function returns
 *    `useSession` has already answered null, the sign-in screen has already
 *    mounted and it has already taken whatever was waiting. A sentence recorded
 *    on the outcome this answers with therefore reached no sign-in screen on any
 *    run, and sat in module state for whichever one mounted next.
 * 3. **End the session.** The one act that decides the outcome, and the only one
 *    the gardener can act on: a session that refused leaves them signed in on
 *    the screen they pressed from, and the control in front of them is the
 *    retry.
 * 4. **Forget the gardener, and only where step 3 released the session.**
 *
 * **Step 4's gate is the rule, and it is stated rather than implied: nothing of
 * the gardener's is let go of while the session that reaches it is still held.**
 * Their season, their answers, what they own and what has not been sent all sit
 * on this phone, and the app cannot read a garden back out of the database yet,
 * so a session that really ended has to leave nothing behind or the next person
 * to sign in is shown the last person's garden and is never offered onboarding.
 * A session that was **not** released is the exact opposite case, and it is one
 * case however it came about. It covers a refusal, where the gardener is still
 * signed in and it is still their garden. It covers a wait that ran out, where
 * the session is held by a call that has not answered: `withinTheWaitBudget` in
 * `removal/budget.ts` bounds how long an act stands still and cancels nothing,
 * so `admin.signOut` is still in flight, auth-js awaits it before it removes the
 * session, and the session on this phone is live. Clearing the keys there is
 * what drew the setting-up screen over a garden that had just been deleted: the
 * device reads no season, the purged account answers no spaces, and the app
 * concludes the gardener has never set one up. So the keys stay, and what
 * protects the next gardener is `settleHandset` in `garden/claim.ts`, which is
 * keyed on the auth user id and clears a garden another gardener claimed.
 *
 * **A bounded wait cannot reorder any of it, and that is why the budget is a
 * bound on waiting rather than a cancellation.** This function goes on running
 * underneath after the act above it has been released, so where the sign-out
 * lands afterwards step 3 really does release the session and step 4 really does
 * run: `useSession` answers null, `Root` swaps to the sign-in screen in the
 * ordinary way, and the sentence that screen says is still the one step 2 left.
 * The gate is read at the moment the session answers rather than at the moment
 * the caller gave up, so the ordering holds however long the caller waited.
 *
 * **Both halves are always attempted, and only step 3 decides the answer.**
 * Clearing only the Supabase session leaves the next sign-in silently reusing
 * the same Google account, which makes signing in as somebody else look broken,
 * so step 1 runs whichever way step 3 answers. And the two are two different
 * answers rather than one: a session that refused is a failure, while an account
 * that stayed cached comes back as a note on an outcome that succeeded, because
 * the gardener is signed out and there is nothing to press. Reporting the second
 * as a failure is what put "I signed you out, but..." over a control offering to
 * sign them out again. When both fail only the session's message is carried,
 * because the gardener is still signed in and what Google remembers is not yet
 * the point.
 *
 * **A session that refused takes the sentence back.** Nothing mounted to say it,
 * and it would be false by the time anything did: pressing again clears the
 * cached account before it tries the session, so the retry that works reports
 * nothing about Google at all. It takes back what this run is holding the band
 * for rather than emptying the band, so a removal note left in front of this
 * call and a sentence another run still owes are both untouched; the handle is
 * what makes that true, and `sign-in/landing-note.ts` says why matching on the
 * sentence itself could not.
 *
 * @param endSession - How to end the Supabase session.
 * @param forgetAccount - How to clear the cached Google account.
 * @param forgetGardener - How to clear what this phone holds for the gardener.
 * @param landingNote - This run's own hold on the band the sign-in screen reads.
 * @returns Whether the gardener is signed out, and what is left to say.
 */
export async function performSignOut(
  endSession: EndSessionCall,
  forgetAccount: ForgetAccountCall,
  forgetGardener: ForgetGardenerCall,
  landingNote: LandingNote,
): Promise<SignOutOutcome> {
  const accountFailure = await forgetAccountFailure(forgetAccount);
  if (accountFailure !== null) landingNote.leave(accountFailure);

  const sessionFailure = await endSessionFailure(endSession);
  if (sessionFailure !== null) {
    landingNote.takeBack();
    return { kind: 'failed', message: sessionFailure };
  }

  await forgetGardener();
  return { kind: 'signed-out', note: accountFailure };
}
