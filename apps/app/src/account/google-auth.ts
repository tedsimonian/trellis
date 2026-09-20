import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import type { Session } from '@supabase/supabase-js';

import { forgetGardener } from '../device/device-store';
import { env } from '../device/env';
import { ensureProfile } from './profile';
import { withinTheWaitBudget } from '../removal/budget';
import { openLandingNote } from '../sign-in/landing-note';
import { performSignOut, type SignOutOutcome } from './sign-out';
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

const PLAY_SERVICES_OUT_OF_DATE = 'This phone needs an up-to-date Google Play Services to sign in.';

const MESSAGE_BY_NATIVE_CODE: Readonly<Record<string, string>> = {
  [statusCodes.IN_PROGRESS]: 'A sign-in is already in progress.',
  [statusCodes.PLAY_SERVICES_NOT_AVAILABLE]: PLAY_SERVICES_OUT_OF_DATE,
};

const NO_REASON_GIVEN = 'Google did not say why. Try again.';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : NO_REASON_GIVEN;
}

function describeFailure(error: unknown): SignInOutcome {
  if (!isErrorWithCode(error)) {
    return { kind: 'failed', message: messageOf(error) };
  }
  if (error.code === statusCodes.SIGN_IN_CANCELLED) {
    return { kind: 'cancelled' };
  }
  return {
    kind: 'failed',
    message: MESSAGE_BY_NATIVE_CODE[error.code] ?? `${messageOf(error)} (${error.code})`,
  };
}

async function claimProfile(session: Session): Promise<SignInOutcome> {
  const outcome = await ensureProfile((args) => supabase.rpc('ensure_profile', args), session);
  if (outcome.kind === 'ready') {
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
    return { kind: 'failed', message: error.message };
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

export async function signOut(): Promise<SignOutOutcome> {
  return await performSignOut(
    () => supabase.auth.signOut(),
    () => GoogleSignin.signOut(),
    forgetGardener,
    openLandingNote(),
  );
}

// Neither GoogleSignin.signOut nor supabase.auth.signOut takes an abort signal, so the wait is bounded here rather than cancelled.
export const signOutWithinTheBudget = withinTheWaitBudget(signOut);
