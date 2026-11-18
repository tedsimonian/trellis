import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { StyleSheet, Text } from 'react-native';

import { textStyle, useThemed } from './theme';
import { PROSE_MEASURE } from './prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    title: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    titleUnderScreenTitle: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export const UnderScreenTitleContext = createContext(false);

export function useTitleUnlessUnderScreenTitle(title: string): string | null {
  return useContext(UnderScreenTitleContext) ? null : title;
}

export type QuestionLeadIn = 'nothing' | 'glyph' | 'label';

const TITLE_GAP_ABOVE: Record<QuestionLeadIn, number> = {
  nothing: 0,
  glyph: tokens.space.sm,
  label: tokens.space.xs,
};

export function QuestionHeading({
  title,
  body = null,
  above = 'nothing',
}: {
  readonly title: string | null;
  readonly body?: React.ReactNode;
  readonly above?: QuestionLeadIn;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const underScreenTitle = useContext(UnderScreenTitleContext);
  return (
    <>
      {title === null ? null : (
        <Text
          accessibilityRole="header"
          style={[
            underScreenTitle ? styles.titleUnderScreenTitle : styles.title,
            { marginTop: TITLE_GAP_ABOVE[above] },
          ]}
        >
          {title}
        </Text>
      )}
      {body === null ? null : <Text style={styles.body}>{body}</Text>}
    </>
  );
}
