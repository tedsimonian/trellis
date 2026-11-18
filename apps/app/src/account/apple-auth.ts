import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { env } from '../device/env';
import { exchangeIdToken, failed, type SignInOutcome } from './id-token-sign-in';
import { ignoreFailure, reasonOf } from '../model/log';
import { CHECK_YOUR_CONNECTION, SOMETHING_WENT_WRONG } from './copy';

const REQUEST_CANCELED = 'ERR_REQUEST_CANCELED';

const REQUESTED_SCOPES = [AppleAuthentication.AppleAuthenticationScope.EMAIL];

const APPLE_ACT = 'Apple sign-in';

function appleSignInIsConfigured(): boolean {
  return Platform.OS === 'ios' && env.EXPO_PUBLIC_APPLE_SIGN_IN === 'enabled';
}

export function useAppleSignInOffered(): boolean {
  const [offered, setOffered] = useState(false);
  useEffect(() => {
    if (!appleSignInIsConfigured()) return;
    let current = true;
    void AppleAuthentication.isAvailableAsync().then((available) => {
      if (current) setOffered(available);
    }, ignoreFailure);
    return () => {
      current = false;
    };
  }, []);
  return offered;
}

function codeOf(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null;
  return typeof error.code === 'string' ? error.code : null;
}

export async function signInWithApple(): Promise<SignInOutcome> {
  try {
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: REQUESTED_SCOPES });
    if (credential.identityToken === null) {
      return failed(APPLE_ACT, 'Apple returned no identity token', SOMETHING_WENT_WRONG);
    }
    return await exchangeIdToken('apple', credential.identityToken);
  } catch (error: unknown) {
    const code = codeOf(error);
    if (code === REQUEST_CANCELED) return { kind: 'cancelled' };
    return failed(
      APPLE_ACT,
      `${reasonOf(error)} (${code ?? 'no code'})`,
      code === null ? CHECK_YOUR_CONNECTION : SOMETHING_WENT_WRONG,
    );
  }
}
