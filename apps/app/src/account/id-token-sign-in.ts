import type { Session } from '@supabase/supabase-js';

import { logFailure } from '../crash/log';
import { supabase } from '../backend/supabase';
import { ensureProfile } from './profile';
import { unmarkSignedOutHere } from './signed-out-here';

export type SignInOutcome =
  | { readonly kind: 'signed-in' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly message: string };

export type IdTokenProvider = 'google' | 'apple';

export const SOMETHING_WENT_WRONG = 'Something went wrong. Try again.';

export const CHECK_YOUR_CONNECTION = 'Check your connection and try again.';

export function rawTextOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function failed(act: string, raw: string, message: string): SignInOutcome {
  logFailure(act, raw);
  return { kind: 'failed', message };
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

export async function exchangeIdToken(
  provider: IdTokenProvider,
  idToken: string,
): Promise<SignInOutcome> {
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider,
    token: idToken,
  });

  // The supabase-js response is a discriminated union rather than a pair of independent fields, so narrowing on the error is what makes data.session a session rather than a nullable one.
  if (error) {
    return failed('Supabase token exchange', error.message, CHECK_YOUR_CONNECTION);
  }

  return await claimProfile(data.session);
}
