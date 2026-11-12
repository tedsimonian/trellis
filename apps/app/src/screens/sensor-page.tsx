import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    page: {
      gap: tokens.space.md,
    },
    purpose: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function SensorPage({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return <View style={useThemed(THEMES).page}>{children}</View>;
}

export function Purpose({ children }: { readonly children: string }): React.JSX.Element {
  return <Text style={useThemed(THEMES).purpose}>{children}</Text>;
}
