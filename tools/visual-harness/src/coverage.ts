/**
 * What the comparison covers, which since 22 August 2026 is every app surface
 * and nothing else.
 *
 * Coverage is stated here rather than implied by whichever files happen to be
 * on the disk. A comparison that quietly skipped half the app would read as a
 * green run, which is the failure this whole instrument exists to prevent.
 *
 * **This file used to pair each app surface with a prototype drawing of it, and
 * it no longer does.** The prototype side is a frozen artefact that no machine
 * we have can refresh, so the comparison was measuring the app against a picture
 * drawn before several settled decisions and was wrong in the same seven places
 * every run. The captain retired that pairing on 21 August 2026 and re-based the
 * comparison on the app's own screens; `../README.md` says in full what a green
 * run now means and what it no longer means. Forty-four surfaces the prototype
 * never drew were photographed and never judged under the old pairing, and all
 * of them are judged now.
 *
 * `SURFACES.md` states the same catalogue in prose. `surfaces.ts` is the
 * machine-readable half and is the one that is true when the two disagree.
 */

import { APP_SURFACES } from './surfaces.js';

/**
 * Every surface the comparison judges, in the order the catalogue names them.
 *
 * One entry an app surface, because each one is judged against a frozen picture
 * of itself. A surface with no frozen picture is not skipped: the pair comes out
 * `missing`, which fails the run whether or not it is gating, so adding a
 * surface without re-baselining is caught rather than silently uncovered.
 *
 * @returns The surface names.
 */
export function judgedSurfaces(): readonly string[] {
  return APP_SURFACES.map((surface) => surface.name);
}

/**
 * Whether a name is a surface the comparison judges.
 *
 * @param name - The name asked for.
 * @returns Whether the catalogue holds it.
 */
export function isJudgedSurface(name: string): boolean {
  return APP_SURFACES.some((surface) => surface.name === name);
}
