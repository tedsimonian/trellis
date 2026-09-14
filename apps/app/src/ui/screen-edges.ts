import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNavigationRail } from '../layout/use-width';
import { STATUS_BAR_STRIP } from './status-strip';

// The app targets Android 16, where edge-to-edge is mandatory and the system bars draw over the app
// whatever the manifest says.
export function useBottomInset(): number {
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
