import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';

/**
 * The figures table: a column of questions and a column of answers.
 *
 * Two columns and no header row. The left one is the question a gardener asks,
 * in the words they ask it in, and the right one is the answer as a number with
 * a unit. The design system's own `table.data`, which is the one place in this
 * product a figure is stated on its own rather than inside a sentence.
 *
 * Nothing here decides anything, and it belongs to no one screen. `day/detail.ts`
 * reads the rows out of a task's justification and the curated record behind it,
 * and `you/place.ts` reads them off the climate cell; a figure neither source
 * carries never reaches this component at all.
 */

/**
 * One line of the table.
 *
 * The qualifier is optional rather than required, because only one of the two
 * callers has anything to qualify a figure with. A row that states a date has
 * nothing to add after it.
 */
export interface TableFigure {
  /** The question, in the gardener's own words. */
  readonly question: string;
  /** The figure, in the gardener's own units, with its unit on it. */
  readonly figure: string;
  /** What follows the figure in plain weight, or nothing where nothing does. */
  readonly qualifier?: string | null;
}

/**
 * How the two columns share the row.
 *
 * `table.data` lets a browser size the first column to its widest question and
 * gives the rest to the figure. React Native has no table layout, so the split
 * is stated rather than measured, and which way it leans depends on which
 * column carries the longer half. It is the caller's to say, because only the
 * caller knows: the component sees one row at a time and the browser sees the
 * whole table at once.
 *
 * **`figureLed`** gives three parts to the figure against two to the question,
 * which is what holds the longest of the task detail's four questions on one
 * line while leaving the qualifier after a figure room to wrap.
 *
 * **`questionLed`** turns that around for a table whose answers are a date and
 * whose questions carry the odds behind it. Three parts to the question is what
 * holds the longest of the place screen's seven on one line.
 */
const COLUMNS = {
  figureLed: { question: 2, figure: 3 },
  questionLed: { question: 3, figure: 2 },
} as const;

/** Which way a table's split leans. */
export type FigureColumns = keyof typeof COLUMNS;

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
    figureCellFigureLed: {
      flexBasis: 0,
      flexGrow: COLUMNS.figureLed.figure,
    },
    figureCellQuestionLed: {
      flexBasis: 0,
      flexGrow: COLUMNS.questionLed.figure,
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
    },
    questionFigureLed: {
      flexGrow: COLUMNS.figureLed.question,
    },
    questionQuestionLed: {
      flexGrow: COLUMNS.questionLed.question,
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

/** Which pair of styles each split draws, so the lookup is a table and not a chain. */
const COLUMN_STYLE = {
  figureLed: { question: 'questionFigureLed', figure: 'figureCellFigureLed' },
  questionLed: { question: 'questionQuestionLed', figure: 'figureCellQuestionLed' },
} as const satisfies Readonly<Record<FigureColumns, { question: string; figure: string }>>;

/**
 * Draws the table.
 *
 * @param props.rows - The figures, in the order the caller fixed them in.
 * @param props.columns - Which way the split leans. See `COLUMNS`.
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
        <View key={row.question} style={styles.row}>
          <Text style={[styles.question, styles[split.question]]}>{row.question}</Text>
          <View style={styles[split.figure]}>
            {/* One `Text` with the qualifier nested in it, so the figure and
                what qualifies it wrap as one phrase. Two of them side by side
                would let a comma end up on a line of its own. */}
            <Text style={styles.figure}>
              {row.figure}
              {row.qualifier === null || row.qualifier === undefined ? null : (
                <Text style={styles.qualifier}>{`, ${row.qualifier}`}</Text>
              )}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
