/**
 * The register: every difference between two pictures of one surface that this
 * repository has already decided is allowed to be there.
 *
 * **It is empty, and that is the point of the re-baseline.** Until 22 August
 * 2026 the comparison judged each app screen against a frozen drawing of it from
 * the design prototype, and eleven entries here excused the places where the two
 * were meant to differ: a different day on the clock, a different garden in the
 * fixture, a screen the prototype never drew at all. The comparison now judges
 * each app screen against a frozen picture of that same screen, so there is
 * nothing of that kind left to excuse. Two pictures of one surface taken from
 * one commit are the same picture, and anything else is a change somebody made.
 *
 * The eleven entries are in the history of this file rather than deleted from
 * the record, and `../README.md` carries what they were about in the register of
 * known-wrong surfaces, which is what a red run should be read against.
 *
 * `register.ts` states the three rules an entry lives under, and the first of
 * them is the one to read before adding a line here: an entry with no authority
 * is not an entry. On an app-against-itself comparison there is a second bar and
 * it is higher. A difference between two captures of one commit is the
 * instrument being unsteady rather than the app disagreeing with a drawing, and
 * an entry that excuses it hides that. Fix the capture. An entry belongs here
 * only where a surface genuinely cannot be photographed twice the same way and
 * somebody with the authority to say so has said it, in writing, with the
 * measurement that shows it.
 */

import type { Divergence } from './register.js';

/**
 * Nothing is excused.
 *
 * See the note above before adding the first entry back.
 */
export const DIVERGENCES: readonly Divergence[] = [];
