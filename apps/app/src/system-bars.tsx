import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';

import type { ColorScheme } from '@trellis/design-tokens';

/**
 * The phone's own two bars, which this app hides.
 *
 * Captain's decision, 14 August 2026: the app runs full screen and the bars are
 * revealed by a swipe. A garden is looked at outdoors on a screen that is
 * already small, and the two bars take 34dp at the top and up to 48 at the
 * bottom of it, which is 11% of the captain's own phone spent saying the time
 * and drawing three buttons the app never needs.
 *
 * **Hiding the bars is not the same thing as edge-to-edge, and only one of the
 * two is a choice.** Edge-to-edge means the app draws underneath the bars.
 * Android 16 made it mandatory and this build targets SDK 36, so it applies
 * whatever the manifest says: `applyEdgeToEdge` in Expo's own prebuild config
 * warns that the option is gone. Hiding the bars is a separate API and still
 * works under it, which is why this file exists at all.
 *
 * **How they come back is settled, and not by anything asked for here.**
 * `setBehaviorAsync` was deprecated to a no-op in SDK 55, so the reveal
 * behaviour cannot be configured; it is already the one the captain described.
 * Both native modules set `systemBarsBehavior` to
 * `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` in the same call that hides the bar:
 * React Native's own `Window.statusBarHide` does it whenever edge-to-edge is
 * on, which on SDK 36 is always, and `expo-navigation-bar`'s
 * `Window.setNavigationBarHidden` does it unconditionally. That is sticky
 * immersive: a swipe brings the bars back over the content and they go again on
 * their own. Read off both sources on 14 August 2026 rather than inferred, and
 * it is worth re-reading on an SDK bump, because nothing in either public API
 * states it.
 *
 * **The theme carries the same request, and it is a different one.** The two
 * `hidden` plugin entries in `app.config.ts` are read by each package's
 * activity lifecycle listener before the JavaScript engine starts, so the bars
 * are already gone behind the splash. Neither listener sets the behaviour, so
 * for the moment before this component mounts a swipe would bring the bars back
 * to stay. That is the launch frame and nothing else.
 *
 * **Every surface still carries its own visible way out**, which is the
 * condition the decision was recorded with: hiding the bar takes the system
 * back control away, and on three-button navigation those buttons were the only
 * visible one. The tab bar, every pushed screen's back control, the onboarding
 * frame's chevron and the scrim over both sheets are all drawn by this product
 * and none of them was ever the system's.
 *
 * The insets go to nothing while the bars are hidden and come back while they
 * are shown, so nothing else in the app had to change: `useFootPadding` and the
 * shell both read what the phone reserved rather than a figure of their own.
 */

/**
 * Both bars, hidden.
 *
 * The status bar's own style is still declared, because it is what is drawn in
 * the moment a swipe brings the bar back over the app's canvas, and because
 * hiding it is a request the platform can refuse. `light` means light content,
 * which is what a dark canvas needs.
 *
 * @param props.scheme - The palette the app is drawing in.
 * @returns Nothing. Both components draw no view of their own.
 */
export function SystemBars({ scheme }: { readonly scheme: ColorScheme }): React.JSX.Element {
  return (
    <>
      <StatusBar hidden style={scheme === 'dark' ? 'light' : 'dark'} />
      <NavigationBar hidden />
    </>
  );
}
