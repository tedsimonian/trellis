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
export type WidthBand = 'narrow' | 'medium' | 'wide';

/**
 * What a drawn scene is inset by, each side, in dp.
 *
 * A picture of a place is the widest thing on a screen, so it spends a step of
 * the spacing scale where prose spends a gutter. It is stated here rather than
 * in `ui/garden/plot-scene.tsx` because it is half of the scene's own width and
 * the width is what this module answers.
 */
const SCENE_INSET = tokens.space.sm;

/**
 * Which band a window of this width sits in.
 *
 * @param width - The window's width in dp, from `useWindowDimensions`.
 * @returns The band.
 */
export function bandFor(width: number): WidthBand {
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
export function contentRegion(width: number): number {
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

/**
 * What the gutter each side actually measures, in dp.
 *
 * `layout.screenGutter` wherever the region can afford it, and less than that
 * once the container has reached its floor. Nought is as narrow as it gets:
 * past that the container overflows, which `containerWidth` states.
 *
 * @param width - The window's width in dp.
 * @returns The gutter in dp.
 */
export function gutterWidth(width: number): number {
  const spare = contentRegion(width) - containerWidth(width);
  return Math.max(0, spare / 2);
}

/**
 * How wide a run of prose is drawn inside a container of a given width, in dp.
 *
 * A line a reader has to track back to the start of is the one thing an
 * unbounded width makes worse, so a run stops at `layout.proseMeasureMax`.
 * 460 is `layout.maxMeasureChars` at 62 spent at `bodyLarge`, whose mean
 * advance over 2,242 characters of real product prose is 7.4133dp: 459.62,
 * which lands on the four point step at 460.
 *
 * What the prose leaves over is the container's own surface holding whatever
 * the surface puts beside a paragraph, never the app's bare ground.
 *
 * @param container - The container the paragraph sits in, in dp.
 * @returns The measure in dp.
 */
export function proseMeasure(container: number): number {
  return Math.min(container, tokens.layout.proseMeasureMax);
}

/**
 * How wide a drawn scene is on a window of this width, in dp.
 *
 * The content region less `SCENE_INSET` each side, which is wider than the
 * container because a picture of a place is the widest thing on the screen. It
 * fills like everything else: `layout.drawnBoxMinWidth` at 388 is the width the
 * smallest plant glyph meets the 12dp type floor at, and it is a floor on the
 * plants rather than a cap on the box. Below it the scene stops shrinking them
 * and shortlists what it cannot draw, which `garden-scale.html` specifies.
 *
 * The scene's height is never a constant. It is this width through the scene's
 * own 348 by 230 coordinate space, at every width: 388 draws 256.44 tall, which
 * is what a 412dp phone already draws, and 603 draws 398.53.
 *
 * @param width - The window's width in dp.
 * @returns The scene's drawn width in dp.
 */
export function sceneWidth(width: number): number {
  return contentRegion(width) - SCENE_INSET * 2;
}
