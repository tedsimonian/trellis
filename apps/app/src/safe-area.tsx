import type React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/**
 * The safe-area provider, behind a seam the visual harness can stand in for.
 *
 * On a phone this is `SafeAreaProvider` and nothing else, which is why it holds
 * no logic. It exists because a browser is not a phone:
 * `react-native-safe-area-context` measures `env(safe-area-inset-*)`, a desktop
 * browser answers zero to all four, and a web capture then reserves nothing
 * where a handset reserves something.
 *
 * **Only the foot is still at stake, and that is `useHeadPadding`'s doing.**
 * The head takes the design system's own 34dp strip as a floor, so it is right
 * in a browser whatever the insets say. The foot is `useSafeAreaInsets().bottom`
 * plus the gap the card draws, which a browser answers zero to, so nine
 * surfaces and the tab bar sat 24dp higher in a picture than the drawing they
 * were being judged against.
 *
 * `safe-area.harness.tsx` is the stand-in that supplies what the drawing
 * reserves, and `metro.config.js` swaps it in under the harness flag alone.
 * Nothing in a shipped bundle reaches it.
 */

/** What wraps the app in its safe-area context. */
export interface SafeAreaProps {
  /** The app. */
  readonly children: React.ReactNode;
}

/**
 * The safe-area context every screen reads its insets from.
 *
 * @param props - The app to wrap.
 * @returns The provider.
 */
export function SafeArea({ children }: SafeAreaProps): React.JSX.Element {
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}
