/**
 * What ending a session did.
 *
 * Two answers, the same shape `SignInOutcome` has. There is no cancellation
 * here: nothing asks the gardener anything on the way out, so a sign-out either
 * finished or it did not.
 */
export type SignOutOutcome =
  { readonly kind: 'signed-out' } | { readonly kind: 'failed'; readonly message: string };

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
 * What is said when the session call threw something that is not an `Error`.
 *
 * First person, like every other sentence the app says about its own failures.
 * Reached only when something outside the client's contract is thrown, so it
 * names the act rather than guessing at a cause.
 */
const SESSION_FAILED = 'I could not sign you out.';

/**
 * What is said when clearing the Google account threw something that is not an
 * `Error`.
 *
 * Separate wording from `SESSION_FAILED`, because the two halves fail for
 * different reasons and the gardener's next move differs: the session is gone
 * either way, and it is the account that is still cached.
 */
const ACCOUNT_FAILED = 'I signed you out, but Google still remembers this account on this phone.';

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
 * @returns What went wrong, or null.
 */
async function forgetAccountFailure(forgetAccount: ForgetAccountCall): Promise<string | null> {
  try {
    await forgetAccount();
    return null;
  } catch (error: unknown) {
    return messageOf(error, ACCOUNT_FAILED);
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
 * When both halves fail the session's message is the one shown, because it is
 * the failure the gardener acts on first.
 *
 * @param endSession - How to end the Supabase session.
 * @param forgetAccount - How to clear the cached Google account.
 * @returns Whether the gardener is signed out, and what to say if not.
 */
export async function performSignOut(
  endSession: EndSessionCall,
  forgetAccount: ForgetAccountCall,
): Promise<SignOutOutcome> {
  let sessionFailure: string | null = null;
  let accountFailure: string | null = null;

  try {
    const { error } = await endSession();
    sessionFailure = error === null ? null : error.message;
  } catch (error: unknown) {
    sessionFailure = messageOf(error, SESSION_FAILED);
  } finally {
    accountFailure = await forgetAccountFailure(forgetAccount);
  }

  const failure = sessionFailure ?? accountFailure;
  return failure === null ? { kind: 'signed-out' } : { kind: 'failed', message: failure };
}
