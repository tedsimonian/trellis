import { color, type ColorScheme } from '@trellis/design-tokens';
import { useFonts } from 'expo-font';
import { StyleSheet, View } from 'react-native';

import GOOGLE_SANS_MEDIUM from '../../assets/fonts/GoogleSans-Medium.ttf';
import SOURCE_SERIF_4_SEMIBOLD from '../../assets/fonts/SourceSerif4-Semibold.ttf';
import { DISPLAY_FONT_FAMILY, useThemed } from './theme';

// Google's sign-in branding guidelines name Google Sans Medium for the button, and following them is required for app verification: https://developers.google.com/identity/branding-guidelines
export const GOOGLE_SANS_FAMILY = 'GoogleSans-Medium';

const FACES = {
  [DISPLAY_FONT_FAMILY]: SOURCE_SERIF_4_SEMIBOLD,
  [GOOGLE_SANS_FAMILY]: GOOGLE_SANS_MEDIUM,
} as const;

const BUNDLED_FONT_WAIT_ID = 'bundled-font-wait';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    canvas: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Holds its children back until `expo-font` has registered the bundled faces. React Native substitutes a face it cannot find rather than failing, so a screen drawn before then looks nearly right on iOS and plainly wrong on Android.
 */
export function BundledFontGate({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [loaded, error] = useFonts(FACES);

  if (error !== null) {
    throw new Error(
      `A bundled face of ${Object.keys(FACES).join(' and ')} could not be registered, so no surface can be drawn: ${error.message}`,
    );
  }

  if (!loaded) return <View style={styles.canvas} testID={BUNDLED_FONT_WAIT_ID} />;
  return <>{children}</>;
}
