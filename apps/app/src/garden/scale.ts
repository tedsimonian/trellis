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
 * `containerCount` is not here. It moved to `@trellis/domain` when the free
 * tier's container ceiling landed, because the captain's reasoning for that
 * figure is that the ladder and the ceiling count the same things, and two
 * definitions of one count would eventually stop agreeing.
 */

/**
 * The most space cards that fit the carousel row without it scrolling.
 *
 * This is where the first rung breaks. Three spaces and the "Add a space" card
 * fill the row exactly; a fourth space starts it scrolling, and a space you have
 * to scroll to find is a space you forget you have.
 *
 * It is `layout.spaceCarouselVisible` rather than a four of its own, because
 * the count the ladder breaks at and the count the row is drawn to hold are one
 * figure and two copies of it would eventually stop agreeing.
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
 * Containers a scene can hold at full size before it has to shrink them.
 *
 * Six is what fits the frame without the glyphs losing height, which is the
 * thing growth stages are told apart by.
 */
const CONTAINERS_AT_FULL_SIZE = 6;

/**
 * Containers above which the scene stops being a map and becomes a shortlist.
 *
 * The floor is a glyph and not a container: scaling stops when a plant glyph
 * would fall below the size at which its growth stages stop being
 * distinguishable, and at that point the drawing is decoration. Thirteen is
 * where that floor lands for the current glyph set, and it moves if the glyph
 * set changes. A gardener with fourteen containers does not need to see all
 * fourteen; they need to know which three to walk to.
 */
const CONTAINERS_BEFORE_SHORTLIST = 12;

/**
 * How the gardener moves between spaces, and what the tab opens on.
 *
 * `single` has no switcher at all, because the space is the garden. `carousel`
 * is a scrolling row of drawn cards under the plot. `index` is a screen of its
 * own, grouped into what is asking and what is quiet. `largeIndex` is that same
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

/** What the plot draws when a space holds this many containers. */
export type ContainerRung = 'full' | 'scaled' | 'asking';

/**
 * Which rung a space with this many containers sits on.
 *
 * @param containers - How many containers are in the space.
 * @returns The rung.
 */
export function containerRung(containers: number): ContainerRung {
  if (containers <= CONTAINERS_AT_FULL_SIZE) return 'full';
  return containers <= CONTAINERS_BEFORE_SHORTLIST ? 'scaled' : 'asking';
}

/**
 * How wide one card in the space carousel is, on a track of a given width.
 *
 * Derived rather than fixed, so the rule the rung above rests on is literally
 * true on every screen: exactly four cards fit the row, which is three spaces
 * and "Add a space". A fixed width would keep the number and lose the rule the
 * moment a phone was wider or narrower than the one it was measured on.
 *
 * The arithmetic is the design system's own. `.spacecar button` is
 * `(100% - spaceCarouselPeek - spaceCarouselVisible x gap) / spaceCarouselVisible`,
 * where the hundred per cent is the track the row's own gutters leave. The peek
 * is what makes a fifth card show its edge rather than hide entirely, so the
 * gaps counted are one per card rather than one per join.
 *
 * The track is the container and never the whole window, because the rail is
 * not part of it: 372 on the reference phone, which lands the card on the 79dp
 * the design system publishes, and 320 at the 360dp floor, which lands it on
 * 66. The container fills, so the card fills with it and reaches 132.75 on the
 * captain's unfolded panel. Fed the window instead it gave 89 on the reference
 * phone, which is the gutters counted as track.
 *
 * @param trackWidth - The width the row of cards has to fill, gutters excluded.
 * @returns The card width, in density-independent pixels.
 */
export function carouselCardWidth(trackWidth: number): number {
  const gaps = tokens.touch.gap * CARDS_PER_CAROUSEL_ROW;
  const spent = trackWidth - tokens.layout.spaceCarouselPeek - gaps;
  return spent / CARDS_PER_CAROUSEL_ROW;
}
