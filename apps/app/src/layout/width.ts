import { tokens } from '@trellis/design-tokens';

/**
 * How wide the screen is, and what the app does about it.
 *
 * `foundations-screen-size.html` states three bands, one rule for how wide a
 * thing draws, and a floor under it. This module is that card as arithmetic,
 * with no React and no device in it, for the same reason the day's stack and
 * the garden's ladder are pure: the failure that matters happens on a folding
 * phone in a garden, and a rule with a decision in it belongs where it can be
 * tested without one.
 *
 * **A container fills the width it is given.** A card, a list, a row, a control
 * and a plot scene each take the width of the container they sit in, and that
 * container is the content region less `layout.screenGutter` each side. Nothing
 * is centred in a box narrower than the screen and no surplus is left as bare
 * ground, so a wide screen is used rather than framed.
 *
 * **Running prose is the one exception**, and it stops at
 * `layout.proseMeasureMax`. That cap is on the paragraph and never on the thing
 * holding it: a card fills and the sentence inside it stops at the measure, so
 * the card's boundary, its status rule, its controls and its marks all take the
 * full width and the words do not. `ui/prose.ts` is where that becomes a style.
 *
 * The captain reversed the old rule on 17 August 2026. Until then a reading
 * column capped at 372dp at every width, which on the captain's own 707dp panel
 * drew 372dp of content between the rail and the edge and left 127.5dp of bare
 * canvas down each side. 372 has not moved and has changed job: it is what a
 * container measures on a 412dp screen, a consequence of the gutters rather
 * than a limit over them.
 *
 * **Every reading of the width comes from `useWindowDimensions`**, which is
 * `use-width.ts`, and never from a device constant: on Android a window can be
 * resized without the device changing, which split screen, a freeform window
 * and a fold all do.
 */

/**
 * The three bands Android publishes as `WindowSizeClass`.
 *
 * Adopted as written rather than invented here, because they are the bands
 * Google Play judges large-screen quality against and our own would lose that
 * yardstick. `narrow` is one column and is what every card in the design system
 * draws. `medium` is the same arrangement with the bottom bar stood on its left
 * edge, and the container takes everything the rail leaves. `wide` is medium
 * plus a second region on a surface that holds a list and a detail, and it is
 * ruled rather than drawn: nothing in this product is designed for it yet.
 */
type WidthBand = 'narrow' | 'medium' | 'wide';

/**
 * Which band a window of this width sits in.
 *
 * @param width - The window's width in dp, from `useWindowDimensions`.
 * @returns The band.
 */
function bandFor(width: number): WidthBand {
  if (width >= tokens.layout.bandWideFrom) return 'wide';
  return width >= tokens.layout.bandMediumFrom ? 'medium' : 'narrow';
}

/**
 * Whether the four destinations stand on the leading edge rather than the foot.
 *
 * From `layout.bandMediumFrom`, which is also the width at which Android stops
 * honouring an app's portrait declaration, so the width at which this product
 * stops being a phone and the width at which the platform stops letting it be
 * one are the same line.
 *
 * @param width - The window's width in dp.
 * @returns True where the navigation rail is drawn.
 */
export function railBeside(width: number): boolean {
  return bandFor(width) !== 'narrow';
}

/**
 * How much of the window is left for the content, in dp.
 *
 * The rail is the only thing that takes width off a container, and it takes the
 * same `layout.navRailWidth` at every width in its band. Everything else on a
 * screen sits inside what this leaves.
 *
 * @param width - The window's width in dp.
 * @returns The content region in dp.
 */
function contentRegion(width: number): number {
  return railBeside(width) ? width - tokens.layout.navRailWidth : width;
}

/**
 * How wide the container is drawn, in dp.
 *
 * The content region less a gutter each side, and it never falls below
 * `layout.containerMin`. 300 answers the one thing on a surface that has nothing
 * to give: the widest status kicker the product can write measures 218.28dp at
 * the `label` step, and the task card spends 4 + 1 + 32 + 20 + 8 across the
 * width around it, so the words need 283.28 and the floor stands 16.72 clear of
 * that. `day/kicker-cap.test-helper.ts` names each of those five terms where it
 * is drawn and turns the 235.00dp that are left into the cap on the copy.
 *
 * A container is the region less two gutters, so it reaches the floor at a
 * 340dp region. Below that the container holds and `gutterWidth` narrows toward
 * nothing, because a gutter holds nothing and a container holds the product.
 * Below a 300dp region the container stands past the glass rather than
 * shrinking, which is a window narrower than anything the design system has
 * drawn and only split screen and a freeform window can produce.
 *
 * @param width - The window's width in dp.
 * @returns The container width in dp.
 */
export function containerWidth(width: number): number {
  const filled = contentRegion(width) - tokens.layout.screenGutter * 2;
  return Math.max(tokens.layout.containerMin, filled);
}
