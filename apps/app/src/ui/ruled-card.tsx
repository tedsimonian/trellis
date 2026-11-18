import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from './theme';
import { PROSE_MEASURE } from './prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    failed: {
      alignSelf: 'stretch',
      borderLeftWidth: tokens.border.heavy,
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    failedHeading: {
      ...textStyle('titleMedium'),
    },
    failedLate: {
      backgroundColor: color('status.late.surface', scheme),
      borderColor: color('status.late.line', scheme),
      borderLeftColor: color('status.late.base', scheme),
    },
    failedLateInk: {
      color: color('status.late.ink', scheme),
    },
    failedRest: {
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
      borderLeftColor: color('status.rest.base', scheme),
    },
    failedRestInk: {
      color: color('status.rest.ink', scheme),
    },
    failedDue: {
      backgroundColor: color('status.due.surface', scheme),
      borderColor: color('status.due.line', scheme),
      borderLeftColor: color('status.due.base', scheme),
    },
    failedDueInk: {
      color: color('status.due.ink', scheme),
    },
    failedSentence: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const HUE_STYLE = {
  late: 'failedLate',
  rest: 'failedRest',
  due: 'failedDue',
} as const satisfies Readonly<Record<RuledHue, string>>;

const HUE_INK = {
  late: 'failedLateInk',
  rest: 'failedRestInk',
  due: 'failedDueInk',
} as const satisfies Readonly<Record<RuledHue, string>>;

const RuledHueContext = createContext<RuledHue>('late');

export type RuledHue = 'late' | 'rest' | 'due';

/**
 * Draws a card ruled in a hue, and hands the hue's ink to its sentences through context. React Native inherits a text style only into a nested `Text`, and a card's sentences are siblings inside a `View`, so nothing carries the ink down on its own.
 */
export function RuledCard({
  heading,
  hue = 'late',
  children,
  testID,
}: {
  readonly heading: string | null;
  readonly hue?: RuledHue;
  readonly children: React.ReactNode;
  readonly testID?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ink = styles[HUE_INK[hue]];
  return (
    <RuledHueContext.Provider value={hue}>
      <View style={[styles.failed, styles[HUE_STYLE[hue]]]} testID={testID}>
        {heading === null ? null : (
          <Text accessibilityRole="header" style={[styles.failedHeading, ink]}>
            {heading}
          </Text>
        )}
        {children}
      </View>
    </RuledHueContext.Provider>
  );
}

export function RuledSentence({ children }: { readonly children: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const hue = useContext(RuledHueContext);
  return <Text style={[styles.failedSentence, styles[HUE_INK[hue]]]}>{children}</Text>;
}
