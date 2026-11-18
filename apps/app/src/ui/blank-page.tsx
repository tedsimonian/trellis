import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { useThemed } from './theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function BlankPage(): React.JSX.Element {
  return <View style={useThemed(THEMES).page} />;
}
