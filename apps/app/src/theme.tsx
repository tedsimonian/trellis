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
 * The metrics of one step of the type scale, without its family.
 *
 * The family is left out on purpose. The system's display family is Source
 * Serif 4, which has to be bundled with `expo-font` and must never fall back to
 * a system serif, because Android has no Georgia. Nothing is bundled yet, so
 * every surface here uses text-family steps only and never a display step, which
 * includes the narrative surfaces the system sets in serif: the date header and
 * the quiet day take the nearest text step until the file ships. Bundling the
 * serif belongs with the rest of the design system's arrival.
 *
 * The case transform is part of the step where the system declares one, so it is
 * read here rather than typed on the style that uses it: the label step is
 * uppercase by definition and a caller that forgot would draw the wrong step.
 *
 * @param step - The scale step to read.
 * @returns The size, leading, weight, tracking and case the system states for it.
 */
export function textStyle(step: TypeToken): TextStyle {
  const metrics = tokens.type.scale[step];
  const { size, lineHeight, weight, letterSpacing } = metrics;
  const base: TextStyle = { fontSize: size, lineHeight, fontWeight: weight, letterSpacing };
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
