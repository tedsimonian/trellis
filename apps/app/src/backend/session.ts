import {
  isAuthRetryableFetchError,
  type AuthTokenResponse,
  type Session,
  type SignInWithIdTokenCredentials,
} from '@supabase/supabase-js';

import type { Unwatch } from '../device/broadcast';
import { supabase } from './supabase';

export type { Session };

export interface SignOutAnswer {
  readonly error: { readonly message: string } | null;
  readonly sessionRemoved: boolean;
  readonly unreachable: boolean;
}

export async function signInWithIdToken(
  provider: SignInWithIdTokenCredentials['provider'],
  idToken: string,
): Promise<AuthTokenResponse> {
  return await supabase.auth.signInWithIdToken({ provider, token: idToken });
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

export async function endSupabaseSession(): Promise<SignOutAnswer> {
  const { error } = await supabase.auth.signOut();
  if (error === null) return { error, sessionRemoved: true, unreachable: false };
  const { data, error: readError } = await supabase.auth.getSession();
  return {
    error,
    sessionRemoved: readError === null && data.session === null,
    unreachable: isAuthRetryableFetchError(error),
  };
}

export async function readSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function watchSession(heard: (session: Session | null) => void): Unwatch {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    heard(session);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}

export async function startTokenRefresh(): Promise<void> {
  await supabase.auth.startAutoRefresh();
}

export async function stopTokenRefresh(): Promise<void> {
  await supabase.auth.stopAutoRefresh();
}
