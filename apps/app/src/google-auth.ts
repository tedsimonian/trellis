import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import type { Session } from '@supabase/supabase-js';

import { forgetGardener } from './device-store';
import { env } from './env';
import { ensureProfile } from './profile';
import { withinTheWaitBudget } from './removal/budget';
import { openLandingNote } from './sign-in/landing-note';
import { performSignOut, type SignOutOutcome } from './sign-out';
import { supabase } from './supabase';

/**
 * What a sign-in attempt did.
 *
 * A cancellation is not a failure and must not be shown as one: closing the
 * account chooser is an ordinary thing to do, and an error banner after it
 * reads as a broken app.
 */
export type SignInOutcome =
  | { readonly kind: 'signed-in' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly message: string };

/**
 * Tells Play Services which OAuth audience to mint the ID token for.
 *
 * The web client, not the Android one, on Android as well as iOS. The Android
 * client authorises this build to ask; the web client is the audience Supabase
 * was told to accept.
 *
 * Safe to call more than once. It only records configuration.
 */
export function configureGoogleSignIn(): void {
  GoogleSignin.configure({ webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
}

/**
 * Whether this phone has signed in with Google before.
 *
 * Play Services holds the answer and this reads it; nothing here remembers or
 * infers it. That is what lets the sign-in screen state the provider the
 * gardener used last time rather than guess at it, which the voice card would
 * make an invented fact.
 *
 * Synchronous, and safe from the first frame: `configureGoogleSignIn` runs once
 * in `index.ts` before the root component is registered.
 *
 * @returns True where an account has signed in on this phone and not been
 *          cleared since.
 */
export function hasSignedInBefore(): boolean {
  return GoogleSignin.hasPreviousSignIn();
}

/**
 * What is said when the phone's Play Services is too old to sign in.
 *
 * Exported because it is the reason `screens-sign-in.html` draws its own failed
 * state with, and the visual harness drives that state so the picture it takes
 * says the same words the app really says rather than a retyped copy of them.
 */
export const PLAY_SERVICES_OUT_OF_DATE =
  'This phone needs an up-to-date Google Play Services to sign in.';

/**
 * The native failures worth rewording, keyed by the code the module reports.
 *
 * Only these two. Every other code is shown as itself, because inventing
 * friendly wording for a failure nobody has seen hides the one detail that
 * would identify it.
 */
const MESSAGE_BY_NATIVE_CODE: Readonly<Record<string, string>> = {
  [statusCodes.IN_PROGRESS]: 'A sign-in is already in progress.',
  [statusCodes.PLAY_SERVICES_NOT_AVAILABLE]: PLAY_SERVICES_OUT_OF_DATE,
};

/**
 * What is said under the heading when Google reported nothing readable.
 *
 * `voice-rules.html` bans *error*, *invalid* and *failed* by name, and this line
 * said "Sign-in failed." until 2026-08-12. What replaces it is not a friendlier
 * guess at the cause: `screens-sign-in.html` is explicit that a made-up reason
 * hides the one detail that would identify the failure, so this says only the
 * true thing, which is that there is no reason to pass on.
 */
const NO_REASON_GIVEN = 'Google did not say why. Try again.';

/**
 * @param error - Whatever was thrown.
 * @returns Its message, or a stand-in when it was not an error.
 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : NO_REASON_GIVEN;
}

/**
 * Turns a thrown sign-in error into something a gardener can act on.
 *
 * @param error - Whatever the native module or Supabase threw.
 * @returns The outcome to show.
 */
function describeFailure(error: unknown): SignInOutcome {
  if (!isErrorWithCode(error)) {
    return { kind: 'failed', message: messageOf(error) };
  }
  if (error.code === statusCodes.SIGN_IN_CANCELLED) {
    return { kind: 'cancelled' };
  }
  // A code the product does not recognise is shown as the platform reported it,
  // which is `screens-sign-in.html`'s own rule: where the reason is not one the
  // product knows, the platform's own sentence is shown rather than a friendly
  // invention. The code goes with it because it is the one detail that would
  // identify the failure, and the sentence alone often does not.
  return {
    kind: 'failed',
    message: MESSAGE_BY_NATIVE_CODE[error.code] ?? `${messageOf(error)} (${error.code})`,
  };
}

/**
 * Gives the new session a profile row, and refuses the sign-in when it cannot.
 *
 * Supabase creates an auth user and stops there. Everything the product owns
 * keys on `profiles.id`, so an auth user with no profile is an account that
 * opens onto nothing, and every screen after this one would have to carry a
 * case for it. Making "signed in" mean "has a profile" is what stops that
 * spreading.
 *
 * The Supabase session alone is ended on failure, and not the cached Google
 * account. Pressing the button again should retry the same account rather than
 * reopening the chooser, because the account was never the problem.
 *
 * @param session - The session Supabase just returned.
 * @returns The outcome to show.
 */
async function claimProfile(session: Session): Promise<SignInOutcome> {
  const outcome = await ensureProfile((args) => supabase.rpc('ensure_profile', args), session);
  if (outcome.kind === 'ready') {
    return { kind: 'signed-in' };
  }

  await supabase.auth.signOut();
  return { kind: 'failed', message: outcome.message };
}

/**
 * Hands Google's ID token to Supabase, which returns a session for the user it
 * belongs to, creating that user on a first sign-in.
 *
 * @param idToken - The token Play Services minted for the configured audience.
 * @returns The outcome to show.
 */
async function exchangeIdToken(idToken: string): Promise<SignInOutcome> {
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });

  // Narrowing on the error is what makes `data.session` a session rather than a
  // nullable one: the response is a union, not a pair of independent fields.
  if (error) {
    return { kind: 'failed', message: error.message };
  }

  return await claimProfile(data.session);
}

/**
 * Signs in with Google natively, then exchanges the resulting ID token for a
 * Supabase session.
 *
 * Native rather than a web redirect, because the ID token has to come from
 * Play Services for the account picker to show the accounts already on the
 * phone. Plan section 12.2: this is the reason a development build exists at
 * all, since it cannot work in Expo Go.
 *
 * The session is not returned. `supabase.auth` is the one holder of it, and
 * `useSession` is watching, so handing a second copy back to the caller would
 * be the duplicated-server-state mistake.
 *
 * @returns What happened, with cancellation distinguished from failure.
 */
export async function signInWithGoogle(): Promise<SignInOutcome> {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();

    if (!isSuccessResponse(response)) {
      return { kind: 'cancelled' };
    }

    const idToken = response.data.idToken;
    if (idToken === null) {
      // Reached when the configured web client id is not one Google will mint a
      // token for. Worth naming, because everything else about the flow looks
      // like it worked.
      return {
        kind: 'failed',
        message: 'Google returned no ID token. Check the web client id.',
      };
    }

    return await exchangeIdToken(idToken);
  } catch (error: unknown) {
    return describeFailure(error);
  }
}

/**
 * Ends the Supabase session and clears the cached Google account.
 *
 * The rule and its two failure paths live in `sign-out.ts`, which knows nothing
 * about Supabase or Play Services. This is the wiring: the four calls the rule
 * needs and nothing else.
 *
 * The third call is what this phone holds for the gardener. `device-keys.ts`
 * says which keys those are and why the theme is not one of them, and
 * `device-store.ts` is the removal.
 *
 * The fourth is this run's own hold on the band the sign-in screen reads, and
 * the rule leaves the sentence itself rather than reporting a note for this
 * function to record. Recording it here was too late by three calls: ending the
 * session is what replaces the screen, `supabase.auth.signOut` tells its
 * subscribers before it resolves, and the sign-in screen takes what is waiting
 * once at mount, so the sentence reached nobody and sat in module state for
 * whichever sign-in screen mounted next. See `sign-in/landing-note.ts`.
 *
 * **The band is opened per call rather than once for this module, and that is
 * what tells two overlapping runs apart.** `signOutWithinTheBudget` below gives
 * a caller its control back after ten seconds while this call is still inside
 * `GoogleSignin.signOut` or `supabase.auth.signOut`, neither of which takes a
 * signal, so a second press really can start a second run over the top of this
 * one. A handle minted here belongs to this run alone, so the later run can no
 * longer take back the sentence the earlier one still owes.
 *
 * @returns Whether the gardener is signed out, and what to say if not.
 */
export async function signOut(): Promise<SignOutOutcome> {
  return await performSignOut(
    () => supabase.auth.signOut(),
    () => GoogleSignin.signOut(),
    forgetGardener,
    openLandingNote(),
  );
}

/**
 * The same sign-out, with the wait on it bounded.
 *
 * All three spenders of the budget take this one export rather than wrapping a
 * call of their own: `removal/post-removal.ts` hands it to the confirmation as
 * the `endSession` step, `navigation.tsx` hands it to the Account screen, and
 * `app.tsx` hands it to the garden that could not be read. The two native calls
 * underneath are the same two whichever of them asks, neither takes a signal,
 * and a control saying it is working with no way off it is the same thing
 * wherever it is drawn, so there is one ceiling and one place it is put on.
 * `removal/budget.ts` holds the figure and the whole of that reasoning.
 *
 * **The bound belongs to this module rather than to either caller, and that is
 * what keeps a sign-out mid-flight photographable.** `metro.config.js` swaps
 * `google-auth.harness.ts` in for this whole module under the visual harness,
 * so a bound built here is swapped along with the call it wraps and the
 * harness's own stand-in is outside the budget by construction. A bound put on
 * at each call site would instead be shipped code holding a stand-in to a ten
 * second ceiling, and the frozen picture of the account screen mid sign-out
 * would be a race against a wall clock.
 *
 * Built once at module load, which is safe because `withinTheWaitBudget` opens
 * a fresh timer inside the call it returns rather than holding one in the
 * closure, so two callers never share a timer or a deadline.
 */
export const signOutWithinTheBudget = withinTheWaitBudget(signOut);
