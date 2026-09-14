import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { NOTHING_PLANTED, NOTHING_PLANTED_SENTENCE } from '../../garden/copy';
import { textStyle, useThemed } from '../../theme';
import { PROSE_MEASURE } from '../prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space['2xs'],
    },
    heading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    sentence: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function NothingPlanted(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <Text style={styles.heading}>{NOTHING_PLANTED}</Text>
      <Text style={styles.sentence}>{NOTHING_PLANTED_SENTENCE}</Text>
    </View>
  );
}
