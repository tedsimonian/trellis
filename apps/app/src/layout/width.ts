import { tokens } from '@trellis/design-tokens';

/**
 * How wide the screen is, and what the app does about it.
 *
 * `foundations-screen-size.html` states three bands, one column that never
 * grows, and a rule for whatever is left over. This module is that card as
 * arithmetic, with no React and no device in it, for the same reason the day's
 * stack and the garden's ladder are pure: the failure that matters happens on a
 * folding phone in a garden, and a rule with a decision in it belongs where it
 * can be tested without one.
 *
 * **The whole change above 412dp is that one block stops growing.** The reading
 * column caps at `layout.readingColumnMax`, which is exactly what a 412dp phone
 * already draws between its two gutters, so the block that carries it is that
 * column plus a gutter each side. Cap that one box and centre it, and every
 * width from 412 up draws the reference phone exactly, with canvas either side
 * and nothing inside it moved.
 *
 * Three things change above 412 and there is no fourth: the bottom bar becomes
 * a left rail from `layout.bandMediumFrom`, a drawn box grows until it meets
 * `layout.drawnBoxMaxWidth` and `layout.drawnBoxMaxHeight`, and the surplus
 * either side of the block is `bg.canvas` and holds nothing. There is no second
 * column at medium and no grid on any surface, because a cap that binds
 * continuously leaves no surplus to grid into.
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
 * draws. `medium` is the same column, capped and centred, with the bottom bar
 * stood on its left edge. `wide` is medium plus a second region on a surface
 * that holds a list and a detail, and it is ruled rather than drawn: nothing in
 * this product is designed for it yet.
 */
export type WidthBand = 'narrow' | 'medium' | 'wide';

/**
 * The block that carries the reading column, in dp.
 *
 * `layout.readingColumnMax` is 372, which is 412 less `layout.screenGutter`
 * each side, so the block around it is 412: the reference phone every card in
 * the design system was drawn, reviewed and photographed at. Derived rather
 * than declared, so the block and the column can never disagree.
 */
export const CONTENT_BLOCK_MAX = tokens.layout.readingColumnMax + tokens.layout.screenGutter * 2;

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
 * How wide the block is drawn on a window of this width.
 *
 * The rail never takes a dp off it: at the medium band's own floor of 600 the
 * rail leaves 520, which still holds the block whole, so the window's width is
 * the only reading needed.
 *
 * @param width - The window's width in dp.
 * @returns The block width in dp, which is the screen below the cap.
 */
export function contentBlockWidth(width: number): number {
  return Math.min(width, CONTENT_BLOCK_MAX);
}

/**
 * How wide the reading column is inside that block.
 *
 * 372 from 412 up, and the screen less its two gutters below that: 320 at the
 * 360dp floor. It is what a surface has to fill a row with, and the space
 * carousel is the one place the app needs it as a number rather than as a
 * boundary.
 *
 * @param width - The window's width in dp.
 * @returns The reading measure in dp.
 */
export function readingMeasure(width: number): number {
  return contentBlockWidth(width) - tokens.layout.screenGutter * 2;
}
