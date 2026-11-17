import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { TableFigure } from './figures';
import { textStyle, useThemed } from './theme';

// React Native has no table layout, so a browser's rule that the first column takes its widest cell has to be stated as a share rather than measured.
const COLUMNS = {
  answerLed: { name: 2, answer: 3 },
  even: { name: 1, answer: 1 },
  nameLed: { name: 3, answer: 2 },
} as const;

export type FigureColumns = keyof typeof COLUMNS;

const CELL_PADDING = {
  paddingHorizontal: tokens.space.sm,
  paddingVertical: tokens.space.xs,
} as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answer: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexBasis: 0,
      ...CELL_PADDING,
    },
    answerAnswerLed: {
      flexGrow: COLUMNS.answerLed.answer,
    },
    answerEven: {
      flexGrow: COLUMNS.even.answer,
    },
    answerNameLed: {
      flexGrow: COLUMNS.nameLed.answer,
      textAlign: 'right',
    },
    measured: {
      color: color('text.primary', scheme),
    },
    name: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexBasis: 0,
      ...CELL_PADDING,
    },
    nameAnswerLed: {
      flexGrow: COLUMNS.answerLed.name,
    },
    nameEven: {
      flexGrow: COLUMNS.even.name,
    },
    nameNameLed: {
      flexGrow: COLUMNS.nameLed.name,
    },
    row: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const COLUMN_STYLE = {
  answerLed: { name: 'nameAnswerLed', answer: 'answerAnswerLed' },
  even: { name: 'nameEven', answer: 'answerEven' },
  nameLed: { name: 'nameNameLed', answer: 'answerNameLed' },
} as const satisfies Readonly<Record<FigureColumns, { name: string; answer: string }>>;

/**
 * Draws figures as a two-column table. React Native has no table layout, so each column takes a stated share rather than its widest cell. Each answer is one `Text` with its runs nested inside, because text flows inline only within a single `Text`, and side-by-side runs would let a comma end up on a line of its own.
 */
export function FiguresTable({
  rows,
  columns,
}: {
  readonly rows: readonly TableFigure[];
  readonly columns: FigureColumns;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const split = COLUMN_STYLE[columns];
  return (
    <View>
      {rows.map((row) => (
        <View key={row.name} style={styles.row}>
          <Text style={[styles.name, styles[split.name]]}>{row.name}</Text>
          {/* React Native flows text inline only within a single `Text`, so two side by side would let a comma end up on a line of its own. */}
          <Text style={[styles.answer, styles[split.answer]]}>
            {row.answer.map((run, index) => (
              <Text
                key={`${row.name}:${String(index)}`}
                style={run.measured ? styles.measured : undefined}
              >
                {run.text}
              </Text>
            ))}
          </Text>
        </View>
      ))}
    </View>
  );
}
