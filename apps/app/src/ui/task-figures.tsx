import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { FigureRow } from '../day/detail';
import { textStyle, useThemed } from '../theme';

/**
 * The figures table: every dimension the crop record holds for one job.
 *
 * Two columns and no header row. The left one is the question a gardener asks,
 * in the words they ask it in, and the right one is the answer as a number with
 * a unit. The design system's own `table.data`, which is the one place in this
 * product a figure is stated on its own rather than inside a sentence.
 *
 * Nothing here decides anything. `day/detail.ts` reads the rows out of the
 * task's justification and the curated record behind it, in a fixed order, and
 * a figure the record does not carry never reaches this component at all.
 */

/**
 * How the two columns share the row.
 *
 * `table.data` lets a browser size the first column to its widest question and
 * gives the rest to the figure. React Native has no table layout, so the split
 * is stated rather than measured: two parts to the question against three to
 * the figure is what holds the longest of the four questions on one line while
 * leaving the qualifier after a figure room to wrap.
 */
const QUESTION_COLUMN_PARTS = 2;
const FIGURE_COLUMN_PARTS = 3;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The figure itself. Primary ink is what marks it out of the row, which is
    // the treatment the shared stylesheet gives `b` inside its own prose: the
    // ink comes up and the step stays where it is. A weight nobody declared
    // would be a step this system does not carry.
    figure: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
    },
    figureCell: {
      flexBasis: 0,
      flexGrow: FIGURE_COLUMN_PARTS,
    },
    // What follows the figure, in the row's own ink rather than the figure's, so
    // that a condition on a number never reads as part of the number.
    qualifier: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    question: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexBasis: 0,
      flexGrow: QUESTION_COLUMN_PARTS,
    },
    // A hairline under every row, which is the whole of the table's furniture.
    // `table.data td` draws it under each cell and nothing draws a vertical.
    row: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws the table.
 *
 * @param props.rows - The figures, in the order the detail view fixed them in.
 */
export function TaskFigures({ rows }: { readonly rows: readonly FigureRow[] }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      {rows.map((row) => (
        <View key={row.question} style={styles.row}>
          <Text style={styles.question}>{row.question}</Text>
          <View style={styles.figureCell}>
            {/* One `Text` with the qualifier nested in it, so the figure and
                what qualifies it wrap as one phrase. Two of them side by side
                would let a comma end up on a line of its own. */}
            <Text style={styles.figure}>
              {row.figure}
              {row.qualifier === null ? null : (
                <Text style={styles.qualifier}>{`, ${row.qualifier}`}</Text>
              )}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
