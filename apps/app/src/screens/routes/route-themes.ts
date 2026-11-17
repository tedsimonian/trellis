import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet } from 'react-native';

/**
 * Builds the route styles. The scene states the canvas because React Navigation otherwise paints its own theme colour behind a scene, which is in neither palette.
 */
function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // React Navigation paints its own default theme colour behind a scene, which is in neither palette, so the canvas is stated here. https://reactnavigation.org/docs/themes
    scene: {
      backgroundColor: color('bg.canvas', scheme),
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

export const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;
