/**
 * The one sentence a sign-out can leave behind for the screen it lands on.
 *
 * **Why this exists at all.** Ending the session and forgetting the account on
 * this phone are two acts, and the second can fail on its own. When it does the
 * gardener has genuinely been signed out, so the account screen that would say
 * so has already been replaced by the sign-in screen. `component-sign-out.html`
 * names that hole in a `rule no` and says the sentence belongs on the surface
 * the app lands on. This is what carries it there.
 *
 * **A module rather than state, because there is no component alive to hold
 * it.** The account screen unmounts the instant the session goes, and the
 * sign-in screen mounts after it, so nothing in the tree spans the two. It is
 * taken rather than read: the sentence is about one sign-out and showing it
 * again on the next visit to this screen would be the app repeating a fact that
 * is no longer new.
 *
 * **It is not a queue.** A second sign-out overwrites the first, because there
 * cannot be two sign-outs to talk about: the first one either ended the session,
 * in which case there was no second, or it did not, in which case it left
 * nothing here.
 */

/** The sentence waiting to be said, or null where there is none. */
let pending: string | null = null;

/**
 * Leaves a sentence for the next sign-in screen.
 *
 * @param note - What is still not true, or null to leave nothing.
 */
export function recordLandingNote(note: string | null): void {
  pending = note;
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
