import { logFailure } from '../model/log';
import { postEnsureProfile } from '../backend/profile';
import { signInWithIdToken, signOut, type Session } from '../backend/session';
import { CHECK_YOUR_CONNECTION } from './copy';
import { ensureProfile } from './profile';
import { unmarkSignedOutHere } from './signed-out-here';

export type SignInOutcome =
  | { readonly kind: 'signed-in' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly message: string };

export type IdTokenProvider = 'google' | 'apple';

export function failed(act: string, raw: string, message: string): SignInOutcome {
  logFailure(act, raw);
  return { kind: 'failed', message };
}

async function claimProfile(session: Session): Promise<SignInOutcome> {
  const outcome = await ensureProfile(postEnsureProfile, session);
  if (outcome.kind === 'ready') {
    await unmarkSignedOutHere();
    return { kind: 'signed-in' };
  }

  await signOut();
  return { kind: 'failed', message: outcome.message };
}

export async function exchangeIdToken(
  provider: IdTokenProvider,
  idToken: string,
): Promise<SignInOutcome> {
  const { data, error } = await signInWithIdToken(provider, idToken);

  if (error) {
    return failed('Supabase token exchange', error.message, CHECK_YOUR_CONNECTION);
  }

  return await claimProfile(data.session);
}
