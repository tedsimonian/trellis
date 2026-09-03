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
 * **This module owns the precedence, and it is the only place that states it.**
 * One act on the way out can leave more than one sentence, because it is several
 * calls and each of them can fail on its own: a deletion that could not take the
 * sign-in identity away leaves its sentence, and the sign-out that runs after it
 * may have a sentence of its own about this handset. Only one band is drawn, so
 * two rules settle which.
 *
 * **Nothing to say clears nothing.** A later act resolving with no note is the
 * ordinary case, so reading it as an instruction to forget would make every
 * clean sign-out erase the sentence the act before it had just left. That is
 * exactly what happened: the deletion left its sentence and the sign-out inside
 * the same act cleared it before the sign-in screen could read it.
 *
 * **A sentence already waiting stands, and a later one does not replace it.**
 * The first was left by the earliest thing that could not be finished, and every
 * call after it ran only because that one did not stop the act, so the first
 * sentence names the deepest thing still standing while a later one is about
 * this handset alone. Overwriting would lose the graver fact with nothing
 * anywhere reporting it, so the loser goes to the log instead; `deleteAccount`
 * is what puts it there, because it is the caller that knows one was left.
 *
 * **Nothing survives the screen the act lands on.** `takeLandingNote` clears as
 * it reads and the sign-in screen calls it once at mount, so a sentence reaches
 * exactly one sign-in screen and no later one. That is what keeps a sign-in that
 * merely could not claim a profile, which ends its own session and lands back
 * here, from surfacing a sentence left over by an earlier act.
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
 * Takes whatever was left, and leaves nothing behind.
 *
 * @returns The sentence, or null where none was left.
 */
export function takeLandingNote(): string | null {
  const note = pending;
  pending = null;
  return note;
}
