/**
 * Throwing away what the browser has already painted, so that a picture is taken
 * off a fresh raster rather than off one carried over from the palette before it.
 *
 * **A page that has stopped changing is not the same as a page that has been
 * painted from nothing.** The browser route photographs a surface in both
 * palettes from one visit: the first picture is taken off a page the browser has
 * just painted, and the second off that same page repainted in the other
 * palette, which the browser does by keeping what it already has and painting
 * the difference into it. Every check between the two agrees, because the two
 * pages really are the same. The words, the router's own title, the geometry
 * claim, the scroll offsets and every computed style read back identical to four
 * decimals; the overlay the palettes fade through is at `opacity: 0` with no
 * animation left on it in both; and four screenshots of either state come back
 * byte for byte identical. What differs is a handful of antialiased edge pixels,
 * and it differs because of what the browser painted a moment earlier rather
 * than because of anything the page holds.
 *
 * Measured on 29 August 2026 on `garden-index-foot`, whose eight index rows each
 * carry a drawn thumbnail in a box with a 10px radius and `overflow: hidden`, so
 * every row has a rounded clip for an edge to land on:
 *
 * - Reached in dark and photographed there, the picture is one file six times
 *   out of six.
 * - Reached in light and switched to dark, it is a different file seven times
 *   out of nine. The two differ at 47 pixels of 334 544, every one at x 20 or
 *   21 and none by more than 3 of 255.
 * - Reversing the palette order moves the fault with it rather than fixing it:
 *   the dark picture then matches the six, and the light one is a file nothing
 *   else ever produced, differing at 66 pixels in the same two columns.
 * - Resizing the viewport for real before the shutter, rather than to the size
 *   it already had, does not close it.
 *
 * So the page is hidden and shown again, which throws the painted result away
 * without moving a single box. `visibility` is the one property that changes
 * what is on the screen and nothing about the layout, and the layout is read
 * back either side of it so the browser cannot fold the pair into no change at
 * all.
 *
 * **The hide and the show are in one task, and a frame between them undoes it.**
 * Letting the browser paint a hidden frame and then showing the page again lets
 * it restore what it had rather than paint again: measured the same day, that
 * variant put `garden-index-foot` back to a picture that depends on the palette
 * order, at both palettes. Repeating the synchronous pair twice changes nothing,
 * so it is done once.
 *
 * **What it does not close.** `onboarding-purpose` still answered with a
 * different file when the palette order was reversed, at 4 pixels of 334 544,
 * one on the leading edge of each of the four choice controls and none by more
 * than 6 of 255. It was stable six runs out of six in the order the harness
 * actually uses, which is `THEMES` in `device.ts` and is fixed at light then
 * dark, so nothing a run does reached it. It is written down rather than chased
 * because the lever that closes it on that surface is the frame-separated
 * variant above, which reopens a larger difference on another. That surface is
 * gone since 5 September 2026, when setting up stopped asking what a bed is
 * for, and the bed's own copy of the question went with the captain's playtest
 * of 11 September 2026, so no surface in the catalogue draws a row of four
 * choice controls at all and the residual has not been measured again. The
 * nearest thing left is `garden-resting`, which draws two of them rather than
 * four.
 */

/**
 * How many frames the browser is asked to produce before it has repainted.
 *
 * Two, because the first is the frame the invalidation is committed in.
 */
export const FRAMES_AFTER_AN_INVALIDATION = 2;

/** What repainting the page cost. */
export interface Repainted {
  /** How long the browser took to put the fresh frame up, in milliseconds. */
  readonly waited: number;
}

/**
 * The page-side function that throws the painted page away and waits for the
 * frame that replaces it.
 *
 * @returns The source of a function answering how long that took.
 */
export function repaintSource(): string {
  return `() => new Promise((painted) => {
    const startedAt = performance.now();
    const page = document.documentElement;
    const held = page.style.visibility;
    page.style.visibility = 'hidden';
    void page.offsetHeight;
    page.style.visibility = held;
    void page.offsetHeight;
    let frames = ${String(FRAMES_AFTER_AN_INVALIDATION)};
    const onFrame = () => {
      frames -= 1;
      if (frames > 0) {
        requestAnimationFrame(onFrame);
        return;
      }
      painted({ waited: Math.round(performance.now() - startedAt) });
    };
    requestAnimationFrame(onFrame);
  })`;
}
