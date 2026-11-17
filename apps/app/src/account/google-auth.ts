import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';

import { forgetGardener } from '../device/device-store';
import { env } from '../device/env';
import {
  CHECK_YOUR_CONNECTION,
  SOMETHING_WENT_WRONG,
  exchangeIdToken,
  failed,
  rawTextOf,
  type SignInOutcome,
} from './id-token-sign-in';
import { withinTheWaitBudget } from './budget';
import { openLandingNote } from './landing-note';
import { markSignedOutHere, unmarkSignedOutHere } from './signed-out-here';
import {
  performSignOut,
  type SignedOutHere,
  type SignOutOutcome,
  type SupabaseSignOutCall,
} from './sign-out';
import { supabase } from '../backend/supabase';

/**
 * Configures Google sign-in with the web client on Android as well as iOS, because Google mints the
 * ID token for the web client and Supabase accepts a token only for that audience.
 */
export function configureGoogleSignIn(): void {
  GoogleSignin.configure({ webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
}

export function hasSignedInBefore(): boolean {
  return GoogleSignin.hasPreviousSignIn();
}

// Google's CommonStatusCodes.NETWORK_ERROR. https://developers.google.com/android/reference/com/google/android/gms/common/api/CommonStatusCodes#NETWORK_ERROR
const PLAY_SERVICES_NETWORK_ERROR_CODE = '7';

const COULD_NOT_REACH_GOOGLE =
  "Couldn't reach Google. Check your connection and try again. Your answers are saved on this phone.";

const PLAY_SERVICES_OUT_OF_DATE = 'Update Google Play services, then try again.';

const MESSAGE_BY_NATIVE_CODE: Readonly<Record<string, string>> = {
  [statusCodes.IN_PROGRESS]: 'Sign-in is already open. Finish it, or wait a moment.',
  [statusCodes.PLAY_SERVICES_NOT_AVAILABLE]: PLAY_SERVICES_OUT_OF_DATE,
  [PLAY_SERVICES_NETWORK_ERROR_CODE]: COULD_NOT_REACH_GOOGLE,
};

function describeFailure(error: unknown): SignInOutcome {
  if (!isErrorWithCode(error)) {
    return failed('Google sign-in', rawTextOf(error), CHECK_YOUR_CONNECTION);
  }
  if (error.code === statusCodes.SIGN_IN_CANCELLED) {
    return { kind: 'cancelled' };
  }
  return failed(
    'Google sign-in',
    `${rawTextOf(error)} (${error.code})`,
    MESSAGE_BY_NATIVE_CODE[error.code] ?? SOMETHING_WENT_WRONG,
  );
}

/**
 * Signs in through Google's own sheet. A success that carries no ID token means the configured web
 * client is not one Google will mint a token for.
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
      // Play Services answers with a success response and a null ID token when the configured web client is not one Google will mint a token for.
      return failed('Google sign-in', 'Google returned no ID token', SOMETHING_WENT_WRONG);
    }

    return await exchangeIdToken('google', idToken);
  } catch (error: unknown) {
    return describeFailure(error);
  }
}

const MARKS_SIGNED_OUT_HERE: SignedOutHere = {
  mark: markSignedOutHere,
  unmark: unmarkSignedOutHere,
};

const LEAVES_NO_MARK: SignedOutHere = {
  mark: () => Promise.resolve(),
  unmark: () => Promise.resolve(),
};

async function endSupabaseSession(): Promise<Awaited<ReturnType<SupabaseSignOutCall>>> {
  const { error } = await supabase.auth.signOut();
  if (error === null) return { error, sessionRemoved: true, unreachable: false };
  const { data, error: readError } = await supabase.auth.getSession();
  return {
    error,
    sessionRemoved: readError === null && data.session === null,
    unreachable: isAuthRetryableFetchError(error),
  };
}

async function signOut(signedOutHere: SignedOutHere): Promise<SignOutOutcome> {
  return await performSignOut(
    endSupabaseSession,
    () => GoogleSignin.signOut(),
    forgetGardener,
    openLandingNote(),
    signedOutHere,
  );
}

// Neither GoogleSignin.signOut nor supabase.auth.signOut takes an abort signal, so the wait is bounded here rather than cancelled.
export const signOutWithinTheBudget = withinTheWaitBudget(() => signOut(MARKS_SIGNED_OUT_HERE));

export const endSessionAfterRemoval = withinTheWaitBudget(() => signOut(LEAVES_NO_MARK));
