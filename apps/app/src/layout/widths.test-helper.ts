/**
 * The four widths every surface in this product is checked at.
 *
 * `screens-at-every-width.html` draws all four and photographs each surface at
 * each: the narrowest supported phone, the reference phone every card in the
 * system was drawn on, the captain's unfolded panel, and the same panel
 * rotated. They are device widths the card publishes, so they are literals
 * here rather than derived, and they live in one file because two tests read
 * them and two copies would eventually stop agreeing.
 *
 * `width.test.ts` ties the floor back to the tokens, at `layout.bandNarrowFrom`.
 * The other three are device widths and nothing derives them.
 */

/** The narrowest window the app supports. Below this a surface is not checked. */
export const FLOOR = 360;

/** The phone every design card was drawn, reviewed and photographed at. */
export const REFERENCE_PHONE = 412;

/** The captain's own folding phone, opened. */
export const UNFOLDED_PORTRAIT = 707;

/** The same panel rotated, which is the widest window the app is checked at. */
export const UNFOLDED_LANDSCAPE = 823;
