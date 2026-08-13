import { color, tokens, type ColorScheme, type TypeToken } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { Animated, StyleSheet, View, type TextStyle } from 'react-native';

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
 * The name the bundled serif is registered under, which is the name the display
 * steps ask for.
 *
 * Read from the token document rather than typed, because it has to be the same
 * string in two places: here, where a style asks for it, and `bundled-fonts.tsx`,
 * where the file is registered. Two spellings of it would draw the platform's own
 * serif and say nothing about it.
 */
export const DISPLAY_FONT_FAMILY = tokens.type.fontFamily.display.token;

/**
 * The metrics of one step of the type scale, and the family it is set in.
 *
 * **The family comes off the step, not off the caller.** Every step in the token
 * document declares which of the system's two families it belongs to, which is
 * the type rule the system states in one line: the serif narrates and the sans
 * instructs. A display step therefore carries the bundled serif, and a text step
 * carries no family at all. That absence is deliberate and the system asks for
 * it: the text family is San Francisco on iOS and Roboto on Android, and naming
 * `System` would pin a choice that belongs to the platform.
 *
 * **A display step is only safe because nothing is drawn until the face is
 * registered.** An unregistered family does not fail, it substitutes: iOS finds
 * Georgia and Android finds its sans, so the surface looks close enough on the
 * phone it was checked on and wrong on the other. `BundledFontGate` in
 * `bundled-fonts.tsx` is what closes that path, by holding the first frame until
 * `expo-font` has the file.
 *
 * The case transform is part of the step where the system declares one, so it is
 * read here rather than typed on the style that uses it: the label step is
 * uppercase by definition and a caller that forgot would draw the wrong step.
 *
 * @param step - The scale step to read.
 * @returns The family, size, leading, weight, tracking and case the system
 *          states for it.
 */
export function textStyle(step: TypeToken): TextStyle {
  const metrics = tokens.type.scale[step];
  const { size, lineHeight, weight, letterSpacing } = metrics;
  const base: TextStyle = {
    fontSize: size,
    lineHeight,
    fontWeight: weight,
    letterSpacing,
    ...(metrics.family === 'display' ? { fontFamily: DISPLAY_FONT_FAMILY } : {}),
  };
  return 'transform' in metrics ? { ...base, textTransform: metrics.transform } : base;
}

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
