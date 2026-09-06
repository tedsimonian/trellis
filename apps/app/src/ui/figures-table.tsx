import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { TableFigure } from '../figures';
import { textStyle, useThemed } from '../theme';

/**
 * The figures table: a column of names and a column of answers.
 *
 * Two columns and no header row. The left one is what is being stated, in the
 * words a gardener would put it in, and the right one is the answer as a number
 * with a unit. The design system's own `table.data`, which is the one place in
 * this product a figure is stated on its own rather than inside a sentence.
 *
 * Nothing here decides anything, and it belongs to no one screen. `day/detail.ts`
 * reads the rows out of a task's justification and the curated record behind it,
 * and `removal/ask.ts` counts what an act would take with it; a figure no source
 * carries never reaches this component at all. The row itself is `figures.ts`,
 * which is also where the producers that went are dated.
 */

/**
 * How the two columns share the row.
 *
 * `table.data` lets a browser size the first column to its widest cell and gives
 * the rest to the other. React Native has no table layout, so the split is
 * stated rather than measured, and which way it leans depends on which column
 * carries the longer half. It is the caller's to say, because only the caller
 * knows: the component sees one row at a time and the browser sees the whole
 * table at once.
 *
 * **`answerLed`** gives three parts to the answer against two to the name,
 * which is what holds the longest of the task detail's four questions on one
 * line while leaving the words after a figure room to wrap.
 *
 * **`nameLed`** turns that around for a table whose names carry more than its
 * answers do. Three parts to the name was measured against the place screen's
 * own rows, whose answers were a date and whose names carried the odds behind
 * it, and that screen stopped drawing a table on 3 September 2026. What draws it
 * now is the confirmation that takes something out, whose names are what would
 * go with the act and whose answers are a count or a day.
 *
 * **`even`** is one share each, and nothing in the app draws it today. It was
 * the read-back's, whose two widest cells were near enough equal ("Two raised
 * beds" against "1.5 m by 1 m"), so a browser gave them a share apiece and every
 * answer started at the same place; the captain's playtest of 5 September 2026
 * took that screen out of setting up. It is kept rather than removed with its
 * caller, because this is an exported union on the one component the design
 * system's `table.data` is drawn by, and narrowing that because one caller went
 * is API damage that is expensive to undo and cheap to avoid. `coverage.ts`
 * records an unreached case the same way.
 */
const COLUMNS = {
  answerLed: { name: 2, answer: 3 },
  even: { name: 1, answer: 1 },
  nameLed: { name: 3, answer: 2 },
} as const;

/** Which way a table's split leans. */
export type FigureColumns = keyof typeof COLUMNS;

/**
 * What one cell of the table is padded by, which is the whole of its spacing.
 *
 * `table.data td` is `padding: 8px 12px`: `space.xs` above and below and
 * `space.sm` at each end. So the 12 is spent **twice** between two neighbouring
 * cells and once at each outer edge of the table, and it belongs to the cell
 * rather than to the row.
 *
 * **This app read it as a gap between the columns until 24 August 2026**, and
 * both halves were at the row: a `gap` of 12 across the middle and nought at the
 * two ends, over a `paddingVertical` the cells never carried. That pulls the
 * figure hard against the right edge of the card and moves the hairline's own
 * inset. Captain's decision of the same day, restating what the card already
 * drew, and the card was right.
 *
 * One object spread into both cells, because the two are the same cell of the
 * same class and a second copy of the pair is a second thing to keep in step.
 */
const CELL_PADDING = {
  paddingHorizontal: tokens.space.sm,
  paddingVertical: tokens.space.xs,
} as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The answer's own column, in the row's ink. What is a measurement comes up
    // out of it; what stands around one does not, so a condition on a number
    // never reads as part of the number.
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
    },
    // A measurement. Primary ink is what marks it out of the row, which is the
    // treatment the shared stylesheet gives `b` inside its own prose: the ink
    // comes up and the step stays where it is. A weight nobody declared would be
    // a step this system does not carry.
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
    // A hairline under every row, which is the whole of the table's furniture.
    // `table.data td` draws it under each cell and nothing draws a vertical. The
    // row carries the rule and no spacing at all: every step of `padding: 8px
    // 12px` belongs to the cells, which is what `CELL_PADDING` states.
    row: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** Which pair of styles each split draws, so the lookup is a table and not a chain. */
const COLUMN_STYLE = {
  answerLed: { name: 'nameAnswerLed', answer: 'answerAnswerLed' },
  even: { name: 'nameEven', answer: 'answerEven' },
  nameLed: { name: 'nameNameLed', answer: 'answerNameLed' },
} as const satisfies Readonly<Record<FigureColumns, { name: string; answer: string }>>;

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
        <View key={row.name} style={styles.row}>
          <Text style={[styles.name, styles[split.name]]}>{row.name}</Text>
          {/* One `Text` with the runs nested inside it, so an answer that runs
              past its column wraps as one phrase rather than breaking between a
              figure and the word holding it. Two of them side by side would let
              a comma end up on a line of its own. */}
          <Text style={[styles.answer, styles[split.answer]]}>
            {row.answer.map((run, index) => (
              // The place in the answer, because a square bed states the same
              // figure twice and the text alone would not tell them apart.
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
