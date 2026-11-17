import { color, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useTheme, type ThemeHandle } from './use-theme';
import { useThemeCrossFade } from './use-theme-cross-fade';

export { DISPLAY_FONT_FAMILY, textStyle } from './type';

const ThemeContext = createContext<ThemeHandle | null>(null);

const THEME_CROSS_FADE_ID = 'theme-cross-fade';

const LAYOUT = StyleSheet.create({ root: { flex: 1 } });

// `StyleSheet.create` allocates, so both palettes are built once at module load.
const COVERS = {
  light: StyleSheet.create({ cover: { backgroundColor: color('bg.canvas', 'light') } }),
  dark: StyleSheet.create({ cover: { backgroundColor: color('bg.canvas', 'dark') } }),
} as const;

/**
 * Provides the theme, and draws a cover that cross-fades a change of scheme. The cover is always drawn rather than mounted for the fade, because a `fading` flag would have to be set from inside an effect, which is the cascading render React asks an effect not to do.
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
        {/* Always drawn rather than mounted for the fade: a `fading` flag would have to be set from inside an effect, which is the cascading render React asks an effect not to do. */}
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

export function useThemeHandle(): ThemeHandle {
  const handle = useContext(ThemeContext);
  if (handle === null) {
    throw new Error('useThemeHandle was called outside ThemeProvider.');
  }
  return handle;
}

export function useScheme(): ColorScheme {
  return useThemeHandle().scheme;
}

export function useThemed<T>(themes: Readonly<Record<ColorScheme, T>>): T {
  return themes[useScheme()];
}
