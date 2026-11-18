import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { themed, useThemed } from './theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = themed(createStyles);

export function BlankPage(): React.JSX.Element {
  return <View style={useThemed(THEMES).page} />;
}
