import { tokens } from '@trellis/design-tokens';

/**
 * The ladder the garden surface climbs as a garden grows.
 *
 * Nothing about the work gets harder as a garden grows, because work is never
 * browsed by space: the Tasks screen hands over one job at a time whether there
 * are three containers or thirty. Growth pressures only the surface a gardener
 * goes to in order to look at what they have, and that surface is allowed to
 * change shape three times.
 *
 * Every rung is a count rather than a judgement, so the surface changes at the
 * same point for everyone and a gardener never wonders why their app looks
 * different from a neighbour's. The counts are the design system's own, and each
 * one is here with the reason it sits where it does, in the same way the day's
 * cap and its closing threshold are constants in `day/`.
 *
 * The ladder is one rung set rather than two as of 3 September 2026. The second
 * was the containers of one space, and every one of its three rungs was a
 * statement about how the scene drew them: at full size, scaled down, or
 * shortlisted to what was asking. The captain's playtest of that day took the
 * scene off this tab, so nothing was left that could read an answer about how it
 * drew. `garden-scale.html` still publishes that ladder; it is the first entry
 * of the `Design system catch-up` list in
 * `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 *
 * `containerCount` is not here. It moved to `@trellis/domain` when the free
 * tier's container ceiling landed, because the captain's reasoning for that
 * figure is that the ladder and the ceiling count the same things, and two
 * definitions of one count would eventually stop agreeing.
 */

/**
 * The most controls that fit the switcher row without it scrolling.
 *
 * This is where the first rung breaks. Three spaces and the "Add a space"
 * control fill the row; a fourth space starts it scrolling, and a space you have
 * to scroll to find is a space you forget you have.
 *
 * It is `layout.spaceCarouselVisible` rather than a four of its own, because
 * the count the ladder breaks at and the count the row is drawn to hold are one
 * figure and two copies of it would eventually stop agreeing. The row is a row
 * of controls sized to their own names since 3 September 2026 rather than one of
 * drawn cards of a derived width, so what the token bounds is how many the row
 * is drawn to hold rather than how wide each one is.
 */
const CARDS_PER_CAROUSEL_ROW = tokens.layout.spaceCarouselVisible;

/**
 * Spaces above which the index needs finding as well as reading.
 *
 * `garden-scale.html` asks for three things at this count. The field that finds
 * one bed by name is built, in `find.ts`, which is what the rung above this
 * figure now draws that the one below it does not. The outdoor and indoor split
 * and the list of the asking spaces alone are still an open request on that
 * card, because both regroup the three groups the index publishes and neither
 * has words of its own yet; both are staged in
 * `docs/design-requests/2026-08-25-nothing-a-gardener-builds-is-capped.md`.
 */
const SPACES_MAKING_A_LARGE_INDEX = 12;

/**
 * How the gardener moves between spaces, and what the tab opens on.
 *
 * `single` has no switcher at all, because the space is the garden. `carousel`
 * is a scrolling row of controls over the space it opens on. `index` is a screen
 * of its own, grouped into what is asking and what is quiet. `largeIndex` is that same
 * screen for a garden big enough that the index has to be found as well as
 * read, and it draws the same three groups with a field over them.
 *
 * The fourth rung was called `searchableIndex` until 22 August 2026 and was
 * named for a search no surface in this product drew. A name is a promise, and
 * a rung named for a feature it does not have reads as built to everything that
 * asks it a question. It is still named for the index it draws rather than for
 * the field, because the field is one of the three things the card asks for at
 * this count and the other two are open; see `SPACES_MAKING_A_LARGE_INDEX`.
 *
 * **No rung is a ceiling.** Every one of them draws every space the gardener
 * has, and the largest is the arrangement a garden of forty is read in rather
 * than the point one stops being drawn. The ruling of 25 August 2026 is that
 * the only thing that may cap what a gardener builds is the plan they are on.
 */
export type SpaceRung = 'single' | 'carousel' | 'index' | 'largeIndex';

/**
 * Which rung a garden of this many spaces sits on.
 *
 * @param spaces - How many spaces the gardener has.
 * @returns The rung.
 */
export function spaceRung(spaces: number): SpaceRung {
  if (spaces <= 1) return 'single';
  if (spaces < CARDS_PER_CAROUSEL_ROW) return 'carousel';
  return spaces < SPACES_MAKING_A_LARGE_INDEX ? 'index' : 'largeIndex';
}
