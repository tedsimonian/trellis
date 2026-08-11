import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import type { Session } from '@supabase/supabase-js';

import { env } from './env';
import { ensureProfile } from './profile';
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
 * The native failures worth rewording, keyed by the code the module reports.
 *
 * Only these two. Every other code is shown as itself, because inventing
 * friendly wording for a failure nobody has seen hides the one detail that
 * would identify it.
 */
const MESSAGE_BY_NATIVE_CODE: Readonly<Record<string, string>> = {
  [statusCodes.IN_PROGRESS]: 'A sign-in is already in progress.',
  [statusCodes.PLAY_SERVICES_NOT_AVAILABLE]:
    'This phone needs an up-to-date Google Play Services to sign in.',
};

/**
 * @param error - Whatever was thrown.
 * @returns Its message, or a stand-in when it was not an error.
 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Sign-in failed.';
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
  return {
    kind: 'failed',
    message: MESSAGE_BY_NATIVE_CODE[error.code] ?? `Google sign-in failed (${error.code}).`,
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
 * about Supabase or Play Services. This is the wiring: the two calls the rule
 * needs, and nothing else.
 *
 * @returns Whether the gardener is signed out, and what to say if not.
 */
export async function signOut(): Promise<SignOutOutcome> {
  return await performSignOut(
    () => supabase.auth.signOut(),
    () => GoogleSignin.signOut(),
  );
}
