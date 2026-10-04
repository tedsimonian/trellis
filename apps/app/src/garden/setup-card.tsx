import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { SetupCall } from './setup';
import { textStyle, useThemed } from '../ui/theme';
import { OutlineButton } from '../ui/controls';
import { PROSE_MEASURE } from '../ui/prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      padding: tokens.space.md,
    },
    caption: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    heading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function SetupCard({
  setup,
  onOpenSetup,
}: {
  readonly setup: SetupCall;
  readonly onOpenSetup: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{setup.heading}</Text>
      <Text style={styles.caption}>{setup.caption}</Text>
      <OutlineButton
        label={setup.label}
        onPress={() => {
          onOpenSetup(setup.spaceId);
        }}
      />
    </View>
  );
}
