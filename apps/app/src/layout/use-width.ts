import { tokens } from '@trellis/design-tokens';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { railBeside, readingMeasure } from './width';

/**
 * The window's width, read the one way the design system allows.
 *
 * `foundations-screen-size.html` is explicit: the band is read from
 * `useWindowDimensions` and never from a device constant, because on Android a
 * window can be resized without the device changing. Split screen, a freeform
 * window and a fold all move it, and a phone that unfolds while the app is open
 * has to redraw rather than keep the arrangement it started in.
 *
 * The rules themselves are in `width.ts`, which has no React in it. These are
 * the three readings a surface actually asks for. The band itself is not one of
 * them: nothing draws by name, everything draws off one of the three answers
 * below, and a hook that returned `'medium'` would invite a surface to decide
 * for itself what medium means.
 */

/**
 * Whether the four destinations stand on the leading edge rather than the foot.
 *
 * @returns True where the navigation rail is drawn.
 */
export function useNavigationRail(): boolean {
  return railBeside(useWindowDimensions().width);
}

/**
 * How wide the reading column is drawn, in dp.
 *
 * @returns The measure in dp: 372 from the reference phone up, 320 at the floor.
 */
export function useReadingMeasure(): number {
  return readingMeasure(useWindowDimensions().width);
}

/**
 * How far a surface drawn over the tabs starts from the leading edge, in dp.
 *
 * Nought while the four destinations are at the foot, and the rail's own drawn
 * width once they are beside the content. **A sheet over a tab surface starts
 * after the rail, and so does its scrim**, which `screens-at-every-width.html`
 * draws on every medium specimen: a rail is persistent navigation, and a sheet
 * that covered it would put a gardener behind a scrim with no way back to
 * another tab.
 *
 * The leading inset is in the figure because it is in the rail's own width: the
 * rail is the component on that edge in landscape, and it grows by the cutout
 * rather than giving a destination's ink up to it.
 *
 * @returns The leading inset in dp.
 */
export function useRailInset(): number {
  const leading = useSafeAreaInsets().left;
  return useNavigationRail() ? tokens.layout.navRailWidth + leading : 0;
}
