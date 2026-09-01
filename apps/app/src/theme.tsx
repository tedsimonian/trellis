import { color, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useTheme, type ThemeHandle } from './use-theme';
import { useThemeCrossFade } from './use-theme-cross-fade';

/**
 * The two things every drawn surface in this app needs: which palette it is in,
 * and how to read a step of the type scale.
 *
 * Both were in the sign-in screen before there was a second screen. They are
 * here now because a second copy of either is a second place the design system
 * can be got wrong.
 *
 * The palette is resolved once, at the root, and handed down. Reading it here
 * rather than in each surface is what lets one rule decide it: the gardener's
 * setting, and the light around the phone. `ambient-scheme` holds that rule.
 */

/**
 * How a step of the type scale is read, and the name the bundled serif carries.
 *
 * Both live in `type.ts` since 1 September 2026 and are re-exported here, so
 * every surface that already reads them from the theme is unchanged. They moved
 * because the crash screen reads the type scale and must not reach this module:
 * `use-theme` below it touches the light sensor, the phone's brightness and
 * device storage, and surviving a module of that kind is what the crash screen
 * is for. `type.ts` says the whole of it.
 */
export { DISPLAY_FONT_FAMILY, textStyle } from './type';

const ThemeContext = createContext<ThemeHandle | null>(null);

/**
 * How a test finds the surface the two palettes fade through.
 *
 * The overlay is hidden from a screen reader and carries no text, so there is
 * nothing else about it for a test to hold on to.
 */
export const THEME_CROSS_FADE_ID = 'theme-cross-fade';

/** The layout of the root, which is the same in both palettes. */
const LAYOUT = StyleSheet.create({ root: { flex: 1 } });

/**
 * The colour the fade passes through, which is the canvas of whichever palette
 * the app is moving to.
 *
 * Built once per palette at module load, for the same reason every screen does
 * it: `StyleSheet.create` allocates, and there are exactly two answers.
 */
const COVERS = {
  light: StyleSheet.create({ cover: { backgroundColor: color('bg.canvas', 'light') } }),
  dark: StyleSheet.create({ cover: { backgroundColor: color('bg.canvas', 'dark') } }),
} as const;

/**
 * Resolves the theme once, for everything under it.
 *
 * It sits above the session rather than inside it, because the sign-in screen is
 * drawn in a palette too and the light does not wait for somebody to sign in.
 *
 * The palette it hands down is the one being drawn rather than the one that was
 * asked for. The two disagree for the length of the cross fade, and
 * `use-theme-cross-fade` says why.
 *
 * @param props.children - The whole app.
 */
export function ThemeProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const handle = useTheme();
  const fade = useThemeCrossFade(handle.scheme);

  return (
    <ThemeContext.Provider value={{ ...handle, scheme: fade.scheme }}>
      <View style={LAYOUT.root}>
        {children}
        {/*
          Always drawn rather than mounted for the fade. It is one inert view at
          opacity nought, and keeping it means the palette is the only state this
          provider holds: a `fading` flag would have to be set from inside an
          effect, which is a cascading render and the one thing React asks an
          effect not to do.
        */}
        <Animated.View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, COVERS[handle.scheme].cover, { opacity: fade.cover }]}
          testID={THEME_CROSS_FADE_ID}
        />
      </View>
    </ThemeContext.Provider>
  );
}

/**
 * The theme setting and the palette it came to.
 *
 * @returns The gardener's choice, the resolved palette, and the setter.
 * @throws {Error} When called outside the provider, which is a wiring mistake
 *         rather than a state a running app can reach.
 */
export function useThemeHandle(): ThemeHandle {
  const handle = useContext(ThemeContext);
  if (handle === null) {
    throw new Error('useThemeHandle was called outside ThemeProvider.');
  }
  return handle;
}

/**
 * Which palette to draw in.
 *
 * @returns The scheme every colour on this surface is read against.
 */
export function useScheme(): ColorScheme {
  return useThemeHandle().scheme;
}

/**
 * Picks the palette's styles for the phone's current theme.
 *
 * Every screen builds both palettes once at module load rather than per render,
 * because `StyleSheet.create` allocates and there are exactly two possible
 * answers. This is the reader for that pair.
 *
 * @param themes - The two style sheets, keyed by scheme.
 * @returns The one for the current theme.
 */
export function useThemed<T>(themes: Readonly<Record<ColorScheme, T>>): T {
  return themes[useScheme()];
}
