import type { SignInOutcome } from './google-auth.ts';
import {
  PLAY_SERVICES_OUT_OF_DATE,
  configureGoogleSignIn,
  hasSignedInBefore as realHasSignedInBefore,
  signInWithGoogle as realSignInWithGoogle,
  signOutWithinTheBudget as realSignOutWithinTheBudget,
} from './google-auth.ts';
import { recordLandingNote } from './sign-in/landing-note';
import { ACCOUNT_STILL_CACHED, STILL_SIGNED_IN, type SignOutOutcome } from './sign-out';

/**
 * Sign-in and sign-out, driven to a named state so the harness can photograph
 * them.
 *
 * `metro.config.js` resolves this file in place of `google-auth.ts` when the
 * visual harness asks it to, and never otherwise. Without it the sign-in screen
 * and the account screen each have exactly one picture: every other state they
 * draw is behind a real Play Services call, and a browser has none.
 *
 * **It delegates unless it is asked not to.** Off the flag this is the real
 * module, so a build without this file signs in exactly as a gardener does.
 *
 * What it does not stand in for is any drawing. Both screens, both controls and
 * every sentence are the real ones: this changes only what the two calls answer.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against the
 * request rather than against the file that wrote it.
 */

/** Where the harness names the state it wants. Device storage, as the others are. */
export const HARNESS_AUTH_KEY = 'trellis.harness.auth.v1';

/**
 * The states this stands in for, and what each one answers.
 *
 * Every one is a drawing `screens-sign-in.html` or `component-sign-out.html`
 * carries. A state the cards draw and the harness cannot reach is a state
 * nobody has ever compared.
 */
const STATES = [
  /** The sign-in screen, mid-flight: the call never answers. */
  'signin-working',
  /** The sign-in screen with a failure on it, in the card's own example. */
  'signin-failed',
  /** The sign-in screen's second variant, for a phone that has signed in before. */
  'signin-returning',
  /** The same, carrying what a half-finished sign-out left behind. */
  'signin-landed',
  /** The account screen, mid-flight. */
  'account-working',
  /** The account screen with a refused sign-out on it. */
  'account-failed',
] as const;

type HarnessAuthState = (typeof STATES)[number];

/** A call that never answers, which is what leaves a control in its working state. */
function neverAnswers<T>(): Promise<T> {
  return new Promise<T>(() => undefined);
}

/**
 * What the harness wrote, or null where it wrote nothing.
 *
 * `localStorage` and not `AsyncStorage`, because the returning variant is
 * answered while the first state is being built and an asynchronous read would
 * draw the first-run screen for a frame first.
 *
 * @returns The state asked for, or null.
 */
function askedFor(): HarnessAuthState | null {
  let flag: string | null = null;
  try {
    flag = globalThis.localStorage.getItem(HARNESS_AUTH_KEY);
  } catch {
    return null;
  }
  return (STATES as readonly string[]).includes(flag ?? '') ? (flag as HarnessAuthState) : null;
}

const ASKED = askedFor();

// The note is left at module load rather than answered from a call, because
// that is where a real one is left: `signOut` records it and the app is
// remounted on the sign-in screen afterwards. See `sign-in/landing-note.ts`.
if (ASKED === 'signin-landed') recordLandingNote(ACCOUNT_STILL_CACHED);

/**
 * Whether this phone has signed in with Google before.
 *
 * @returns What the harness asked for, or the real answer.
 */
export function hasSignedInBefore(): boolean {
  if (ASKED === 'signin-returning' || ASKED === 'signin-landed') return true;
  if (ASKED === null) return realHasSignedInBefore();
  return false;
}

/**
 * Signs in with Google, or does whatever the harness asked for instead.
 *
 * @returns What happened.
 */
export async function signInWithGoogle(): Promise<SignInOutcome> {
  if (ASKED === 'signin-working') return await neverAnswers<SignInOutcome>();
  // The reason `screens-sign-in.html` draws its own failed state with, read off
  // the app's own table rather than retyped, so the picture says what the app
  // really says.
  if (ASKED === 'signin-failed') return { kind: 'failed', message: PLAY_SERVICES_OUT_OF_DATE };
  return await realSignInWithGoogle();
}

/**
 * Ends the session, or does whatever the harness asked for instead.
 *
 * **The whole point of the first arm is that it is unbounded here.** The real
 * export spends the wait budget, which answers after ten seconds and releases
 * the control, and `account-working` is the frozen picture of that control still
 * working. Metro swaps this file in for the whole module, so the bound goes with
 * it and the state holds for as long as a capture needs rather than for ten
 * seconds, which is what keeps that surface a picture rather than a race against
 * a wall clock.
 *
 * **This is the only sign-out the module stands in for, because it is the only
 * one anything reaches.** There was an unbounded `signOut` beside it until
 * 5 September 2026, in the days when the two surfaces took the raw call and put
 * the bound on themselves; `navigation.tsx` and `removal/post-removal.ts` both
 * take the bounded export now, so the stand-in for the other one answered
 * nobody. A dead arm in a file Metro swaps in wholesale is worse than a dead
 * arm anywhere else, because no unit test loads this file at all and the only
 * thing that would ever have run it is a capture.
 *
 * @returns Whether the gardener is signed out, and what to say if not.
 */
export async function signOutWithinTheBudget(): Promise<SignOutOutcome> {
  if (ASKED === 'account-working') return await neverAnswers<SignOutOutcome>();
  if (ASKED === 'account-failed') return { kind: 'failed', message: STILL_SIGNED_IN };
  return await realSignOutWithinTheBudget();
}

export { configureGoogleSignIn };
export type { SignInOutcome };
