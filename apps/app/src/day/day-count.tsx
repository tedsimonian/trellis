import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text } from 'react-native';

import { textStyle, themed, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    count: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingHorizontal: tokens.layout.screenGutter,
      paddingBottom: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
  });
}

const THEMES = themed(createStyles);

export function DayCount({ label }: { readonly label: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.count}>{label}</Text>;
}
