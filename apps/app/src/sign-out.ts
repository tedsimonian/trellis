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
 * Ends the Supabase session and clears the cached Google account.
 *
 * Both halves, always, and in that order. Clearing only the Supabase session
 * leaves the next sign-in silently reusing the same Google account, which makes
 * signing in as somebody else look broken. That is why the second half runs in a
 * `finally`: the first half refusing is exactly the case where the account would
 * otherwise stay cached.
 *
 * The session half reports failure two ways, and both are read. Supabase
 * resolves to `{ error }` when the server refuses, and throws when it cannot be
 * reached at all.
 *
 * **The two halves are two different answers, not one.** A session that refused
 * is a failure: the gardener is still signed in and the control is the retry.
 * An account that stayed cached is not: the gardener is signed out and there is
 * nothing to press, so it comes back as a note on an outcome that succeeded.
 * Reporting the second as a failure is what put "I signed you out, but..." over
 * a control offering to sign them out again.
 *
 * When both halves fail only the session's message is carried, because the
 * gardener is still signed in and what Google remembers is not yet the point.
 *
 * **A third act follows the two, and only when the session really ended.** The
 * gardener's season, their answers, what they own and what has not been sent all
 * sit on this phone, and the app cannot read a garden back out of the database
 * yet, so leaving them there shows the next person to sign in the last person's
 * garden and never offers them onboarding. A session that refused is exactly the
 * case where none of it may be touched: the gardener is still signed in, this is
 * still their garden, and the control in front of them is the retry.
 *
 * @param endSession - How to end the Supabase session.
 * @param forgetAccount - How to clear the cached Google account.
 * @param forgetGardener - How to clear what this phone holds for the gardener.
 * @returns Whether the gardener is signed out, and what is left to say.
 */
export async function performSignOut(
  endSession: EndSessionCall,
  forgetAccount: ForgetAccountCall,
  forgetGardener: ForgetGardenerCall,
): Promise<SignOutOutcome> {
  let sessionFailure: string | null = null;
  let accountFailure: string | null = null;

  try {
    const { error } = await endSession();
    sessionFailure = error === null ? null : error.message;
  } catch (error: unknown) {
    sessionFailure = messageOf(error, STILL_SIGNED_IN);
  } finally {
    accountFailure = await forgetAccountFailure(forgetAccount);
  }

  if (sessionFailure !== null) return { kind: 'failed', message: sessionFailure };

  await forgetGardener();
  return { kind: 'signed-out', note: accountFailure };
}
