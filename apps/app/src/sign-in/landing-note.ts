/**
 * The one sentence an act on the way out can leave for the screen it lands on.
 *
 * **Why this exists at all.** Ending the session and forgetting the account on
 * this phone are two acts, and the second can fail on its own. When it does the
 * gardener has genuinely been signed out, so the account screen that would say
 * so has already been replaced by the sign-in screen. `component-sign-out.html`
 * names that hole in a `rule no` and says the sentence belongs on the surface
 * the app lands on. This is what carries it there. Deleting an account leaves
 * one the same way, for a graver reason; see `deleteAccount` in
 * `removal/write.ts`.
 *
 * **A module rather than state, because there is no component alive to hold
 * it.** The account screen unmounts the instant the session goes, and the
 * sign-in screen mounts after it, so nothing in the tree spans the two. It is
 * taken rather than read: the sentence is about one act, and showing it again on
 * the next visit to this screen would be the app repeating a fact that is no
 * longer new.
 *
 * **A sentence is left before the session ends, so the screen that mounts on
 * that ending is the screen that takes it.** `supabase.auth.signOut` tells its
 * subscribers before it resolves, so `useSession` has already answered null, the
 * sign-in screen has already mounted and `takeLandingNote` has already run by
 * the time that call comes back. Both acts that can leave a sentence therefore
 * leave it in front of that call rather than after it, each through a call it is
 * handed: `performSignOut` in `sign-out.ts` and `deleteAccount` in
 * `removal/write.ts`. Recording one afterwards said nothing to anybody, and
 * there is no longer anywhere in the app that does it.
 *
 * **This module owns the precedence, and it is the only place that states it.**
 * One act on the way out can leave more than one sentence, because it is several
 * calls and each of them can fail on its own: a deletion that could not take the
 * sign-in identity away leaves its sentence, and the sign-out that runs after it
 * may have a sentence of its own about this handset. Only one band is drawn, so
 * three rules settle which.
 *
 * **Nothing to say clears nothing.** A later act resolving with no note is the
 * ordinary case, so reading it as an instruction to forget would make every
 * clean sign-out erase the sentence the act before it had just left.
 *
 * **A sentence already waiting stands, and a later one does not replace it.**
 * The first was left by the earliest thing that could not be finished, and every
 * call after it ran only because that one did not stop the act, so the first
 * sentence names the deepest thing still standing while a later one is about
 * this handset alone. Overwriting would lose the graver fact with nothing
 * anywhere reporting it, so the loser goes to the log instead; `deleteAccount`
 * is what puts it there, because it is the caller that knows one was left.
 *
 * **A sentence taken back is a sentence about an act that did not happen.** A
 * sign-out whose session refused leaves the gardener signed in on the screen
 * they pressed from, so no sign-in screen mounted to read what it had left and
 * the sentence would be false by the time one did, because the retry clears the
 * cached account before it tries the session again. `withdrawLandingNote` is how
 * that act takes its own sentence back, and it names the sentence rather than
 * emptying the band, so a removal note left in front of it is untouched.
 *
 * **Nothing outlives the act that left it.** `takeLandingNote` clears as it
 * reads and the sign-in screen calls it once at mount, so a sentence reaches
 * exactly one sign-in screen and no later one. An act that could not end its
 * session at all mounts no such screen, though, and a sentence nobody took would
 * then sit here refusing every later act's for the life of the process, which
 * would make the log line naming the loser untrue. So `clearLandingNote` empties
 * the band the moment a session is established, which is `use-session.ts`. That
 * is also what keeps a sign-in that merely could not claim a profile, and so
 * ends its own session and lands back here, from surfacing a sentence left over
 * by an earlier act.
 */

/** The sentence waiting to be said, or null where there is none. */
let pending: string | null = null;

/**
 * Leaves a sentence for the next sign-in screen, where nothing is waiting.
 *
 * @param note - What is still not true, or null where there is nothing to say.
 */
export function recordLandingNote(note: string | null): void {
  if (note === null) return;
  if (pending !== null) return;
  pending = note;
}

/**
 * Takes a sentence back, and only where it is still the one waiting.
 *
 * The act that left it is the only caller. Naming the sentence rather than
 * emptying the band is the whole of the guard: an act takes back its own and
 * never one another act left in front of it.
 *
 * @param note - The sentence this act left.
 */
export function withdrawLandingNote(note: string): void {
  if (pending !== note) return;
  pending = null;
}

/**
 * Empties the band, whatever is in it.
 *
 * Called where a session is established rather than where one ends, because a
 * sentence is about the act that left it and a gardener signing in has left that
 * act behind. See `use-session.ts`, which is the one caller.
 */
export function clearLandingNote(): void {
  pending = null;
}

/**
 * Takes whatever was left, and leaves nothing behind.
 *
 * @returns The sentence, or null where none was left.
 */
export function takeLandingNote(): string | null {
  const note = pending;
  pending = null;
  return note;
}
