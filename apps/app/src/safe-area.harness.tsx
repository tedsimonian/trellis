import type React from 'react';
import { Platform, type PlatformOSType } from 'react-native';
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  type EdgeInsets,
  type Metrics,
  type Rect,
} from 'react-native-safe-area-context';

import { SafeArea as RealSafeArea, type SafeAreaProps } from './safe-area.tsx';

/**
 * The safe-area context as the design system's own frame draws it, in a browser
 * that has no frame to measure.
 *
 * `metro.config.js` resolves this file in place of `safe-area.tsx` when the
 * visual harness asks it to, and never otherwise.
 *
 * A browser reports no safe-area insets at all, so a web capture is a picture
 * of an app that was told the phone reserved nothing. That is not a difference
 * between the app and the design, it is a difference between a browser and a
 * phone, and left in it drags a shape score down on every surface at once.
 *
 * So the harness states the two figures the drawing states, and the real
 * components lay themselves out against them. The insets are supplied through
 * the two contexts directly rather than through `SafeAreaProvider`, because the
 * provider measures the browser and would overwrite anything handed to it.
 *
 * **On a phone it delegates, and it did not until 19 August 2026.** This file
 * carried no condition of any kind, so a device build made under the harness
 * flag was told it had 34dp of status bar and 24dp of pill whatever the handset
 * in the room actually reserved. A phone measures its own edges correctly, and
 * a stand-in that overwrites a true reading with the drawing's own figures makes
 * a device picture less true rather than more. The condition is the platform
 * rather than the flag, because the flag is what put this file in the bundle and
 * cannot also be what decides it does nothing.
 *
 * **The head is belt and braces and the foot is the one that bites.**
 * `ui/screen-edges.ts` floors the head at the same 34, so that edge is right in
 * a browser with or without this file; the two figures agreeing is the point,
 * not a duplication. The foot has no floor, deliberately, because what the
 * phone reserves down there is 24dp of pill or 48 of buttons and neither is a
 * number the app may choose.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/**
 * The status bar the design system draws, in density-independent pixels.
 *
 * `.statusbar` in the prototype's `ds-shared.css`, which is the same 34
 * `STATUS_BAR_STRIP` in `ui/screen-edges.ts` reads off the same declaration.
 */
const STATUS_BAR = 34;

/**
 * The home bar the design system draws, in density-independent pixels.
 *
 * `.homebar` in the same file, which draws the gesture-navigation pill. A
 * handset on three-button navigation reserves 48 instead, and the harness draws
 * what the design system drew rather than what one phone does.
 */
const HOME_BAR = 24;

/**
 * The frame the design system draws, in density-independent pixels.
 *
 * `.phone` and `.screen.tall` in `ds-shared.css`, which is the same frame
 * `DEVICE_HEIGHT` in `tools/visual-harness/src/device.ts` sizes the capture
 * viewport to. The height read 760 until 2026-08-16, when the design system
 * and the prototype both moved to the tall variant; the two figures have to
 * agree, or the app lays itself out against a screen 52dp shorter than the one
 * it is being photographed in.
 */
const FRAME: Rect = { x: 0, y: 0, width: 412, height: 812 };

/** The four insets, as the context wants them. */
const INSETS: EdgeInsets = { top: STATUS_BAR, bottom: HOME_BAR, left: 0, right: 0 };

/**
 * The frame and insets both contexts are pinned to, built once.
 *
 * `Metrics` is the library's own name for the pair, so the shape this states is
 * the shape the two contexts are declared against rather than one of its own.
 */
const PINNED: Metrics = { frame: FRAME, insets: INSETS };

/**
 * What the harness states in place of a measurement, or nothing where the
 * platform can make one.
 *
 * @param os - The platform the app is running on.
 * @returns The drawing's own frame and insets, or null to measure.
 */
export function pinnedSafeAreaOn(os: PlatformOSType): Metrics | null {
  return os === 'web' ? PINNED : null;
}

/**
 * The safe-area context, fixed at what the drawing reserves or measured by the
 * phone.
 *
 * @param props - The app to wrap.
 * @returns The two contexts filled in, or the app's own provider.
 */
export function SafeArea({ children }: SafeAreaProps): React.JSX.Element {
  const pinned = pinnedSafeAreaOn(Platform.OS);
  if (pinned === null) return <RealSafeArea>{children}</RealSafeArea>;
  return (
    <SafeAreaFrameContext.Provider value={pinned.frame}>
      <SafeAreaInsetsContext.Provider value={pinned.insets}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
}
