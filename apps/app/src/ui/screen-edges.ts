import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNavigationRail } from '../layout/use-width';
import { STATUS_BAR_STRIP } from './status-strip';

/**
 * Reads the bottom inset the system bars take. The app targets Android 16, where edge-to-edge is mandatory and the bars draw over the app whatever the manifest says, and gesture and three-button navigation reserve different insets on one device, so no fixed figure can stand in for it.
 */
function useBottomInset(): number {
  return useSafeAreaInsets().bottom;
}

export function useFootPadding(gap: number): number {
  return useBottomInset() + gap;
}

export function useHeadPadding(): number {
  return Math.max(useSafeAreaInsets().top, STATUS_BAR_STRIP);
}

export function useTabBottomInset(): number {
  const reserved = useBottomInset();
  return useNavigationRail() ? reserved : 0;
}
