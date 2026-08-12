import { tokens } from '@trellis/design-tokens';
import type { GardenSpace } from '@trellis/domain';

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
 */

/**
 * The most space cards that fit the carousel row without it scrolling.
 *
 * This is where the first rung breaks. Three spaces and the "Add a space" card
 * fill the row exactly; a fourth space starts it scrolling, and a space you have
 * to scroll to find is a space you forget you have.
 */
const CARDS_PER_CAROUSEL_ROW = 4;

/** Spaces above which the index needs finding as well as reading. */
const SPACES_NEEDING_SEARCH = 12;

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
 * own, grouped into what is asking and what is quiet. `searchableIndex` is the
 * same screen with search and an outdoor and indoor split, and it is the one
 * rung this slice does not draw, because search in the garden index is undrawn.
 */
export type SpaceRung = 'single' | 'carousel' | 'index' | 'searchableIndex';

/**
 * Which rung a garden of this many spaces sits on.
 *
 * @param spaces - How many spaces the gardener has.
 * @returns The rung.
 */
export function spaceRung(spaces: number): SpaceRung {
  if (spaces <= 1) return 'single';
  if (spaces < CARDS_PER_CAROUSEL_ROW) return 'carousel';
  return spaces < SPACES_NEEDING_SEARCH ? 'index' : 'searchableIndex';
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
 * How many containers a space actually has.
 *
 * A container record carries a quantity, so three grow bags by the fence are one
 * row in the data and three things in the garden. The ladder counts what the
 * gardener owns, because that is what crowds the picture.
 *
 * @param space - The space.
 * @returns The count of individual containers.
 */
export function containerCount(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

/**
 * How wide one card in the space carousel is, on a row of a given width.
 *
 * Derived rather than fixed, so the rule the rung above rests on is literally
 * true on every screen: exactly four cards fit the row, which is three spaces
 * and "Add a space". A fixed width would keep the number and lose the rule the
 * moment a phone was wider or narrower than the one it was measured on.
 *
 * @param rowWidth - The width the carousel has to fill, insets included.
 * @returns The card width, in density-independent pixels.
 */
export function carouselCardWidth(rowWidth: number): number {
  const gaps = tokens.touch.gap * (CARDS_PER_CAROUSEL_ROW - 1);
  const padding = tokens.space.md * 2;
  return (rowWidth - padding - gaps) / CARDS_PER_CAROUSEL_ROW;
}

/**
 * How wide the drawing on one of those cards is.
 *
 * The card's own width less its padding, which is what a thumbnail is: the same
 * drawing as the plot at a size where a plant glyph is well under the floor its
 * growth stages can be told apart at. It still draws the plants, because saying
 * something is growing is a claim that survives the size; what it drops is the
 * asking ring, which the row's own word already carries.
 *
 * @param cardWidth - The width of the card it sits on.
 * @returns The thumbnail width, in density-independent pixels.
 */
export function carouselThumbWidth(cardWidth: number): number {
  return cardWidth - tokens.space.xs * 2;
}
