import { logFailure } from '../crash/log';
import { recordLandingNote, type LandingNote } from './landing-note';

export type SignOutOutcome =
  | {
      readonly kind: 'signed-out';
      readonly note: string | null;
    }
  | { readonly kind: 'failed'; readonly message: string };

export type EndSessionCall = () => PromiseLike<SignOutOutcome>;

export type SupabaseSignOutCall = () => PromiseLike<{
  readonly error: { readonly message: string } | null;
  readonly sessionRemoved: boolean;
  readonly unreachable: boolean;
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

const SERVER_NOT_REACHED =
  "You're signed out on this phone. We couldn't reach the server to finish.";

const ACCOUNT_STILL_CACHED = "You're signed out. Google may still offer this account next time.";

async function forgetAccountFailure(forgetAccount: ForgetAccountCall): Promise<string | null> {
  try {
    await forgetAccount();
    return null;
  } catch {
    return ACCOUNT_STILL_CACHED;
  }
}

function failureMessageOf(unreachable: boolean): string {
  return unreachable ? SIGN_OUT_UNREACHABLE : SIGN_OUT_REFUSED;
}

type EndedSession =
  | { readonly kind: 'confirmed' }
  | { readonly kind: 'phone-only' }
  | { readonly kind: 'failed'; readonly message: string };

/**
 * Ends the Supabase session and says whether the server and the phone both heard it.
 * Supabase resolves to `{ error }` where the server refuses or cannot be reached, and has often
 * already removed the phone's session by then, so `sessionRemoved` decides between `phone-only` and
 * `failed`, and `unreachable` picks the connection message for a failure. It throws only where it
 * could not run at all.
 */
async function endSessionResult(endSession: SupabaseSignOutCall): Promise<EndedSession> {
  try {
    const { error, sessionRemoved, unreachable } = await endSession();
    if (error === null) return { kind: 'confirmed' };
    logFailure('sign-out', error.message);
    if (sessionRemoved) return { kind: 'phone-only' };
    return { kind: 'failed', message: failureMessageOf(unreachable) };
  } catch (error: unknown) {
    logFailure('sign-out', String(error));
    return { kind: 'failed', message: SIGN_OUT_UNREACHABLE };
  }
}

function serverNoteOf(ended: EndedSession): string | null {
  return ended.kind === 'phone-only' ? SERVER_NOT_REACHED : null;
}

/**
 * Signs the gardener out of Google and Supabase and forgets them on this phone. The landing note
 * and the signed-out mark are written before the session ends, because `supabase.auth.signOut`
 * tells its subscribers before it resolves, and the signed-out tree reads both as it mounts.
 */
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
  const ended = await endSessionResult(endSession);
  if (ended.kind === 'failed') {
    landingNote.takeBack();
    await signedOutHere.unmark();
    return { kind: 'failed', message: ended.message };
  }

  const serverNote = serverNoteOf(ended);
  recordLandingNote(serverNote);
  await forgetGardener();
  return { kind: 'signed-out', note: accountFailure ?? serverNote };
}
