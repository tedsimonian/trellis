import { err, ok, type Result } from '@trellis/domain';

/**
 * Taking a person's sign-in identity away, which is the last thing an account
 * deletion has to do and the one thing the migrations cannot.
 *
 * `packages/domain/src/identity.ts` holds the route and the answer shape, and the
 * credential that can delete an auth user lives here rather than on the phone,
 * which is why the call is made here. What this file holds is the order, and
 * the order is the point: the identity goes **after** the product database has
 * let go of the profile, never before. `apps/app/src/removal/write.ts` already
 * keeps that shape for the two acts it had, and the reasoning is its own: a
 * session ended in front of the write would leave a gardener on the sign-in
 * screen with an account still standing. One turn further out, an identity
 * deleted in front of the purge would leave a garden in the database with
 * nobody able to sign in and reach it, and `purge_profile` is granted to the
 * gardener alone, so nothing could ever delete it afterwards.
 *
 * **So this route refuses while the product still holds a profile for the
 * caller**, and that refusal is what makes the order a property rather than a
 * convention: it cannot be reversed by a caller who asks in the wrong order,
 * including one that is not this phone.
 *
 * The three calls arrive as arguments rather than being reached for, which is
 * the split `apps/app/src/removal/write.ts`, `profile.ts` and `sign-out.ts` all
 * keep: the rule can be driven with no Supabase client behind it, and
 * `steps.ts` is the wiring with no decision in it.
 */

/** Why an identity was not taken away. */
export type IdentityRefusal =
  /** The request carried no session, or one the platform would not recognise. */
  | 'no_session'
  /** The product database still holds a profile for that identity. */
  | 'the_account_is_still_here'
  /** The product database could not be asked whether it does. */
  | 'the_product_could_not_be_asked'
  /** The platform was asked and kept the identity anyway. */
  | 'the_platform_kept_it';

/**
 * What the act did.
 *
 * A refusal carries both halves on purpose: `because` is what the route answers
 * with, and `reason` is the sentence behind it, which is written to a log and
 * never drawn. See `component-states.html`, which puts no code in front of a
 * gardener.
 */
export type IdentityRemoval =
  | { readonly kind: 'deleted' }
  | { readonly kind: 'refused'; readonly because: IdentityRefusal; readonly reason: string };

/**
 * What is said when the caller still has a profile.
 *
 * It is stated here rather than read off the database, because the database's
 * answer is simply that a row exists and the interesting half is what that
 * means about the order the acts were asked for in.
 */
const ACCOUNT_STILL_HERE =
  'The product still holds a profile for this identity, so the account has not been deleted yet.';

/** The three calls this rule makes. */
export interface IdentityRemovalSteps {
  /** Reads whose session a request carried, answering the identity's own id. */
  readonly readCaller: (token: string) => PromiseLike<Result<string, string>>;
  /** Asks the product database whether it still holds a profile for that id. */
  readonly accountIsStillHere: (profileId: string) => PromiseLike<Result<boolean, string>>;
  /** Takes the identity away, for good. */
  readonly deleteIdentity: (profileId: string) => PromiseLike<Result<void, string>>;
}

/**
 * States a refusal.
 *
 * @param because - Which refusal it is.
 * @param reason - The sentence behind it, for the log.
 * @returns The refusal.
 */
function refused(because: IdentityRefusal, reason: string): IdentityRemoval {
  return { kind: 'refused', because, reason };
}

/**
 * Answers whose identity may go, or why none may.
 *
 * Two questions in one answer, because they are one question: an identity may
 * go when a session names it and the product has already let go of the profile
 * under it.
 *
 * The caller is read from the session and never from the request body, so there
 * is no identifier for a caller to name. A gardener can therefore only ever
 * delete their own identity, which is the same ownership rule every
 * `SECURITY DEFINER` function in `supabase/migrations` keeps, made here by
 * having nothing else to read rather than by a predicate.
 *
 * @param steps - The calls.
 * @param token - The session the request carried.
 * @returns The identity to take away, or the refusal to answer with.
 */
async function clearedToGo(
  steps: IdentityRemovalSteps,
  token: string,
): Promise<Result<string, IdentityRemoval>> {
  const caller = await steps.readCaller(token);
  if (!caller.ok) return err(refused('no_session', caller.error));
  const held = await steps.accountIsStillHere(caller.value);
  if (!held.ok) return err(refused('the_product_could_not_be_asked', held.error));
  return held.value
    ? err(refused('the_account_is_still_here', ACCOUNT_STILL_HERE))
    : ok(caller.value);
}

/**
 * Takes the caller's own sign-in identity away.
 *
 * @param steps - The calls.
 * @param token - The session the request carried.
 * @returns What happened.
 */
export async function removeIdentity(
  steps: IdentityRemovalSteps,
  token: string,
): Promise<IdentityRemoval> {
  const identity = await clearedToGo(steps, token);
  if (!identity.ok) return identity.error;
  const gone = await steps.deleteIdentity(identity.value);
  return gone.ok ? { kind: 'deleted' } : refused('the_platform_kept_it', gone.error);
}
