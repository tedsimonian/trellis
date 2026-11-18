import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, type TextProps } from 'react-native';

import { textStyle, useThemed } from './theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    secondary: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    muted: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws body-sized text in a quieter colour than the primary text.
 *
 * @param style - layout only: margins, padding, alignment or measure. The tone sets the type and the colour.
 */
export function BodyText({
  tone = 'secondary',
  style,
  ...text
}: TextProps & { readonly tone?: 'secondary' | 'muted' }): React.JSX.Element {
  return <Text {...text} style={[useThemed(THEMES)[tone], style]} />;
}
