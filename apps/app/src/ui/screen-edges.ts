import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * The clear space the app keeps at the two edges the phone can take.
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
 *
 * **The head is the same rule with a floor under it, and the floor is what the
 * captain's other decision made necessary.** Hiding both system bars takes the
 * top inset to nothing on a phone whose camera is under the display, so the
 * date at the top of the day would sit against the glass on that handset and
 * 30dp down on a punch-hole one, for a reason the gardener cannot see. Every
 * screen card in the design system is drawn with a status bar over it, so the
 * strip the app keeps is that same strip whether the phone is drawing anything
 * in it or not.
 */

/**
 * The strip every screen card is drawn under, in dp.
 *
 * `.statusbar` in the design system's shared stylesheet is `height: 34px`, and
 * every screen card puts one over the screen. It is the least the app may sit
 * from the top of the glass, and it is a floor rather than an addition: where
 * the phone reserves more, such as a punch-hole camera or a status bar the
 * gardener has brought back, the phone's own figure stands.
 *
 * **This being needed at all is a question for the design system**, staged in
 * `docs/design-requests/2026-08-14-running-full-screen.md`: the system has
 * never drawn a screen with the bars hidden, so it has not said whether a full
 * screen app keeps this strip or reclaims it.
 */
const STATUS_BAR_STRIP = 34;

/**
 * Whatever the phone reserved at the bottom of the glass, on its own.
 *
 * What a surface owes the phone when it already draws its own clear space
 * above that strip, such as a stage that is centred inside its own padding.
 * Adding a gap on top of one it has already drawn would be paying twice.
 *
 * @returns The strip the phone reserved, in dp.
 */
export function useBottomInset(): number {
  return useSafeAreaInsets().bottom;
}

/**
 * The gap a surface wants under its last row, plus whatever the phone reserved.
 *
 * @param gap - The clear space the design system draws under the last row, in dp.
 * @returns The padding to draw, in dp.
 */
export function useFootPadding(gap: number): number {
  return useBottomInset() + gap;
}

/**
 * The clear space the shell keeps over the first row of any screen.
 *
 * @returns The padding to draw, in dp.
 */
export function useHeadPadding(): number {
  return Math.max(useSafeAreaInsets().top, STATUS_BAR_STRIP);
}
