import { logFailure } from '../crash/log';
import type { LandingNote } from './landing-note';

export type SignOutOutcome =
  | {
      readonly kind: 'signed-out';
      readonly note: string | null;
    }
  | { readonly kind: 'failed'; readonly message: string };

export type EndSessionCall = () => PromiseLike<SignOutOutcome>;

export type SupabaseSignOutCall = () => PromiseLike<{
  readonly error: { readonly message: string } | null;
}>;

// The native Google sign-in module reports failure by throwing, so its resolved value says nothing.
export type ForgetAccountCall = () => PromiseLike<unknown>;

export type ForgetGardenerCall = () => PromiseLike<unknown>;

export interface SignedOutHere {
  readonly mark: () => PromiseLike<unknown>;
  readonly unmark: () => PromiseLike<unknown>;
}

const SIGN_OUT_REFUSED = 'Something went wrong. Try again.';

const SIGN_OUT_UNREACHABLE = 'Check your connection and try again.';

const ACCOUNT_STILL_CACHED = "You're signed out. Google may still offer this account next time.";

async function forgetAccountFailure(forgetAccount: ForgetAccountCall): Promise<string | null> {
  try {
    await forgetAccount();
    return null;
  } catch {
    return ACCOUNT_STILL_CACHED;
  }
}

// Supabase resolves to `{ error }` where the server refuses the sign-out, and throws where it cannot be reached at all.
async function endSessionFailure(endSession: SupabaseSignOutCall): Promise<string | null> {
  try {
    const { error } = await endSession();
    if (error === null) return null;
    logFailure('sign-out', error.message);
    return SIGN_OUT_REFUSED;
  } catch (error: unknown) {
    logFailure('sign-out', error instanceof Error ? error.message : String(error));
    return SIGN_OUT_UNREACHABLE;
  }
}

export async function performSignOut(
  endSession: SupabaseSignOutCall,
  forgetAccount: ForgetAccountCall,
  forgetGardener: ForgetGardenerCall,
  landingNote: LandingNote,
  signedOutHere: SignedOutHere,
): Promise<SignOutOutcome> {
  const accountFailure = await forgetAccountFailure(forgetAccount);
  // `supabase.auth.signOut` tells its subscribers before it resolves, so the sign-in screen has
  // mounted and taken the note by the time the call below answers.
  if (accountFailure !== null) landingNote.leave(accountFailure);

  // The mark is written before the session ends for the same reason the note is: the signed-out tree reads it as it mounts.
  await signedOutHere.mark();
  const sessionFailure = await endSessionFailure(endSession);
  if (sessionFailure !== null) {
    landingNote.takeBack();
    await signedOutHere.unmark();
    return { kind: 'failed', message: sessionFailure };
  }

  await forgetGardener();
  return { kind: 'signed-out', note: accountFailure };
}
