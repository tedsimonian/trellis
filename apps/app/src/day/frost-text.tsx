import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import type { Run } from './frost';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { FrostIcon } from '../ui/icons';
import { StatusLine } from './status-line';

const SENTENCE_GLYPH_SIZE = tokens.icon.size.sm;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    line: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space['2xs'],
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('status.cold.ink', scheme),
      flexShrink: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function FrostTag({ word }: { readonly word: string }): React.JSX.Element {
  return <StatusLine mark="frost" phrase={word} role="cold" />;
}

export function FrostSentence({ sentence }: { readonly sentence: string }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.line}>
      <FrostIcon color={color('status.cold.ink', scheme)} size={SENTENCE_GLYPH_SIZE} />
      <Text style={styles.sentence}>{sentence}</Text>
    </View>
  );
}

/**
 * Draws the runs as one `Text`, with the freezing figures in the cold ink. React Native flows text inline only within a single `Text`, so a row of them would let a marked figure be pushed onto a line of its own.
 */
export function FrostMarkedText({
  runs,
  style,
}: {
  readonly runs: readonly Run[];
  readonly style: StyleProp<TextStyle>;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <Text style={style}>
      {runs.map((run, index) =>
        run.freezing ? (
          <Text
            key={`${String(index)}:${run.text}`}
            style={{ color: color('status.cold.ink', scheme) }}
          >
            {run.text}
          </Text>
        ) : (
          run.text
        ),
      )}
    </Text>
  );
}
