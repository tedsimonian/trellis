import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import type { Session } from '@supabase/supabase-js';

import { logFailure } from '../crash/log';
import { forgetGardener } from '../device/device-store';
import { env } from '../device/env';
import { ensureProfile } from './profile';
import { withinTheWaitBudget } from './budget';
import { openLandingNote } from './landing-note';
import { markSignedOutHere, unmarkSignedOutHere } from './signed-out-here';
import { performSignOut, type SignedOutHere, type SignOutOutcome } from './sign-out';
import { supabase } from '../backend/supabase';

export type SignInOutcome =
  | { readonly kind: 'signed-in' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly message: string };

// Google mints the ID token for the web client as its audience and Supabase accepts a token only for that audience, so the web client is configured on Android as well as iOS. https://supabase.com/docs/guides/auth/social-login/auth-google
export function configureGoogleSignIn(): void {
  GoogleSignin.configure({ webClientId: env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
}

export function hasSignedInBefore(): boolean {
  return GoogleSignin.hasPreviousSignIn();
}

const PLAY_SERVICES_OUT_OF_DATE = 'Update Google Play services, then try again.';

const SOMETHING_WENT_WRONG = 'Something went wrong. Try again.';

const CHECK_YOUR_CONNECTION = 'Check your connection and try again.';

const MESSAGE_BY_NATIVE_CODE: Readonly<Record<string, string>> = {
  [statusCodes.IN_PROGRESS]: 'Sign-in is already open. Finish it, or wait a moment.',
  [statusCodes.PLAY_SERVICES_NOT_AVAILABLE]: PLAY_SERVICES_OUT_OF_DATE,
};

function rawTextOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function failed(act: string, raw: string, message: string): SignInOutcome {
  logFailure(act, raw);
  return { kind: 'failed', message };
}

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

async function claimProfile(session: Session): Promise<SignInOutcome> {
  const outcome = await ensureProfile((args) => supabase.rpc('ensure_profile', args), session);
  if (outcome.kind === 'ready') {
    await unmarkSignedOutHere();
    return { kind: 'signed-in' };
  }

  await supabase.auth.signOut();
  return { kind: 'failed', message: outcome.message };
}

async function exchangeIdToken(idToken: string): Promise<SignInOutcome> {
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });

  // The supabase-js response is a discriminated union rather than a pair of independent fields, so narrowing on the error is what makes data.session a session rather than a nullable one.
  if (error) {
    return failed('Supabase token exchange', error.message, CHECK_YOUR_CONNECTION);
  }

  return await claimProfile(data.session);
}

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

    return await exchangeIdToken(idToken);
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

async function signOut(signedOutHere: SignedOutHere): Promise<SignOutOutcome> {
  return await performSignOut(
    () => supabase.auth.signOut(),
    () => GoogleSignin.signOut(),
    forgetGardener,
    openLandingNote(),
    signedOutHere,
  );
}

// Neither GoogleSignin.signOut nor supabase.auth.signOut takes an abort signal, so the wait is bounded here rather than cancelled.
export const signOutWithinTheBudget = withinTheWaitBudget(() => signOut(MARKS_SIGNED_OUT_HERE));

export const endSessionAfterRemoval = withinTheWaitBudget(() => signOut(LEAVES_NO_MARK));
