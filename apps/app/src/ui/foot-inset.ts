import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * The clear space a surface keeps under its own last row.
 *
 * **Every surface that reaches the bottom of the glass owes the phone whatever
 * it has reserved down there, and only the tab bar was paying it.** The app
 * targets Android 16, where edge-to-edge is mandatory and cannot be opted out
 * of, so the system bars draw over the app whatever the manifest says. The
 * shell in `app.tsx` protects the top edge and leaves the bottom to whichever
 * surface is standing on it, which is right for a tabbed screen and wrong for
 * every screen and sheet the tab bar is not under.
 *
 * The captain hit it on a real phone on 14 August 2026: "The full season
 * calendar if it has nothing in it, is hard to read as it is below the app line
 * on the bottom." An empty season sheet is short, so its whole body sits inside
 * the reserved strip; a full one only loses its last row, which is why it went
 * unnoticed. Four other surfaces had the same hole, so the sheet was an
 * instance rather than the defect.
 *
 * **The figure is read and never chosen.** The handset that reported this is on
 * three-button navigation, whose bar measures 48dp there, and the same phone in
 * gesture navigation reserves 24. A number written into a style is therefore
 * wrong on one of the two modes on one device, and wrong again on the next
 * device. `useSafeAreaInsets` is what the phone actually reserved.
 *
 * The design system draws the gesture pill and not the three-button bar, so its
 * cards are 24dp shorter at the foot than the captain's phone is. That is a
 * difference for the system to settle rather than something to compensate for
 * here: this adds the gap the card asks for to the strip the phone took, and
 * neither figure is invented.
 */

/**
 * The gap a surface wants under its last row, plus whatever the phone reserved.
 *
 * @param gap - The clear space the design system draws under the last row, in dp.
 * @returns The padding to draw, in dp.
 */
export function useFootPadding(gap: number): number {
  return useSafeAreaInsets().bottom + gap;
}
