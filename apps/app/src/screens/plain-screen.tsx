import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';

/**
 * A destination with one heading and one sentence on it.
 *
 * Garden and Diary are both real destinations with nothing drawn on them yet.
 * The design system's answer to a screen with nothing on it is to state the
 * position rather than to report an absence, so each says what it is and what is
 * not built, and neither apologises or offers something optional to do.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    heading: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
      gap: tokens.space.sm,
      justifyContent: 'center',
      padding: tokens.layout.screenGutter,
    },
    sentence: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws one of those destinations.
 *
 * @param props.heading - What the screen is.
 * @param props.sentence - What is true about it today.
 */
export function PlainScreen({
  heading,
  sentence,
}: {
  readonly heading: string;
  readonly sentence: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.page}>
      <Text style={styles.heading}>{heading}</Text>
      <Text style={styles.sentence}>{sentence}</Text>
    </View>
  );
}
