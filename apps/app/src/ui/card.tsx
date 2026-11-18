import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from './theme';
import { cardSurface } from './card-surface';
import { elevation } from './elevation';
import { PROSE_MEASURE } from './prose';
import { BodyText } from './body-text';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    card: {
      ...cardSurface(scheme),
      ...elevation('raised'),
    },
    cardTaken: {
      ...elevation('flat'),
      backgroundColor: color('bg.sunken', scheme),
    },
    cardGrowth: {
      borderLeftColor: color('status.growth.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardDue: {
      borderLeftColor: color('status.due.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardLate: {
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    cardAnswer: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export type CardRule = 'growth' | 'due' | 'late';

const RULE_STYLE: Readonly<Record<CardRule, 'cardGrowth' | 'cardDue' | 'cardLate'>> = {
  growth: 'cardGrowth',
  due: 'cardDue',
  late: 'cardLate',
};

export function Card({
  heading,
  body = null,
  rule = null,
  taken = false,
  asHeader = false,
  children = null,
}: {
  readonly heading: string;
  readonly body?: string | null;
  readonly rule?: CardRule | null;
  readonly taken?: boolean;
  readonly asHeader?: boolean;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      style={[
        styles.card,
        rule === null ? null : styles[RULE_STYLE[rule]],
        taken && styles.cardTaken,
      ]}
    >
      <CardTitle asHeader={asHeader} body={body} heading={heading} />
      {children}
    </View>
  );
}

function CardTitle({
  heading,
  body,
  asHeader,
}: {
  readonly heading: string;
  readonly body: string | null;
  readonly asHeader: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (body === null) return <Text style={styles.cardAnswer}>{heading}</Text>;
  return (
    <>
      <Text accessibilityRole={asHeader ? 'header' : undefined} style={styles.cardHeading}>
        {heading}
      </Text>
      <BodyText style={PROSE_MEASURE}>{body}</BodyText>
    </>
  );
}
