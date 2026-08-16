import type React from 'react';
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context';

import type { SafeAreaProps } from './safe-area.tsx';

/**
 * The safe-area context as the design system's own frame draws it.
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
 * **The head is now belt and braces and the foot is the one that bites.**
 * `ui/screen-edges.ts` floors the head at the same 34, so that edge is right in
 * a browser with or without this file; the two figures agreeing is the point,
 * not a duplication. The foot has no floor, deliberately, because what the
 * phone reserves down there is 24dp of pill or 48 of buttons and neither is a
 * number the app may choose.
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
const FRAME = { x: 0, y: 0, width: 412, height: 812 };

/** The four insets, as the context wants them. */
const INSETS = { top: STATUS_BAR, bottom: HOME_BAR, left: 0, right: 0 };

/**
 * The safe-area context, fixed at what the drawing reserves.
 *
 * @param props - The app to wrap.
 * @returns The two contexts, filled in.
 */
export function SafeArea({ children }: SafeAreaProps): React.JSX.Element {
  return (
    <SafeAreaFrameContext.Provider value={FRAME}>
      <SafeAreaInsetsContext.Provider value={INSETS}>{children}</SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
}
