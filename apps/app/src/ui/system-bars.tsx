import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';

import type { ColorScheme } from '@trellis/design-tokens';

// Android 16 makes edge-to-edge mandatory and this build targets SDK 36, so it applies whatever the manifest says: Expo's prebuild warns that its `applyEdgeToEdge` option is gone.
// Both native modules set `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` in the same call that hides a bar, and `setBehaviorAsync` is a no-op from SDK 55, so the reveal cannot be configured.

/**
 * Hides both system bars. Hiding is a request the platform can refuse, and a swipe brings a bar back, so the status bar still takes a `style` for the content it draws then. The swipe cannot be configured: both native modules set it in the same call that hides a bar, and `setBehaviorAsync` does nothing from SDK 55.
 */
export function SystemBars({ scheme }: { readonly scheme: ColorScheme }): React.JSX.Element {
  return (
    <>
      <StatusBar hidden style={scheme === 'dark' ? 'light' : 'dark'} />
      <NavigationBar hidden />
    </>
  );
}
