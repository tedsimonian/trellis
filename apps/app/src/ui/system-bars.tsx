import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';

import type { ColorScheme } from '@trellis/design-tokens';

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
