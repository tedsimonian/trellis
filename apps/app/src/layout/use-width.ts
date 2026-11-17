import { tokens } from '@trellis/design-tokens';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { containerWidth, railBeside } from './width';

/**
 * Says whether the navigation rail sits beside the content at the window's width. On Android a window is resized without the device changing, by split screen, a freeform window or a fold, so the width is read from `useWindowDimensions` and never from a device constant.
 */
export function useNavigationRail(): boolean {
  return railBeside(useWindowDimensions().width);
}

export function useContainerWidth(gutter?: number): number {
  return containerWidth(useWindowDimensions().width, gutter);
}

const SHORT_WINDOW_HEIGHT = 700;

export function useShortWindow(): boolean {
  return useWindowDimensions().height < SHORT_WINDOW_HEIGHT;
}

const NORMAL_TEXT_SCALE = 1;

export function useTextScale(): number {
  return Math.max(useWindowDimensions().fontScale, NORMAL_TEXT_SCALE);
}

export function useRailInset(): number {
  const leading = useSafeAreaInsets().left;
  return useNavigationRail() ? tokens.layout.navRailWidth + leading : 0;
}
