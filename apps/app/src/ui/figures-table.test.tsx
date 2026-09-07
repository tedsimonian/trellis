import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { formatMeasurement } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { figureRange } from '../day/copy';
import { METRIC } from '../day/season.test-helper';
import { measured, words, type TableFigure } from '../figures';
import { ThemeProvider } from '../theme';
import { drawn, styleOf } from './drawn.test-helper';
import { FiguresTable, type FigureColumns } from './figures-table';

/**
 * The figures table, proved to state a figure the way the design system does.
 *
 * Two columns, a hairline under each row, and nothing else. The one part worth a
 * test beyond that is the words after a figure: they belong to the figure they
 * follow, so they have to be inside the same run of text rather than beside it,
 * or a comma ends up alone on a line.
 *
 * Two surfaces write a row and one component draws it, which is `figures.ts`'s
 * own account of who its producers are: the task detail view through
 * `day/detail.ts`, and the confirmation that takes something out through
 * `removal/ask.ts`. There were four, and the place screen's two frost bands went
 * on 3 September 2026 and setting up's read-back went on 5 September 2026, each
 * on the captain's playtest of its own day, so the second drawing of this table
 * and the test that held it went with them and the furniture is held here.
 */

/** The palette every case below is drawn in. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved. See `controls.test.tsx`. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The two figures a real record publishes, written the way a gardener reads them.
 *
 * Through the conversion layer rather than typed out, because a figure and its
 * unit are joined in exactly one place in this product and a test that typed the
 * unit here would be the second place.
 */
const DEPTH = formatMeasurement({ value: 12.7, unit: 'mm' }, METRIC);
const SPACING = figureRange(
  formatMeasurement({ value: 2.5, unit: 'cm' }, METRIC),
  formatMeasurement({ value: 10.2, unit: 'cm' }, METRIC),
);

/** What follows the thinning distance, which is a cue rather than a date. */
const WHEN_TO_THIN = 'once the first true leaves open';

/** What joins a qualifier onto the figure it follows, as `day/detail.ts` writes it. */
const QUALIFIER = `, ${WHEN_TO_THIN}`;

/** The rows a direct sowing of a real crop produces, as `day/detail.ts` writes them. */
const ROWS: readonly TableFigure[] = [
  { name: 'How deep', answer: [measured(DEPTH)] },
  { name: 'Thin to', answer: [measured(SPACING), words(QUALIFIER)] },
];

/**
 * Draws the table.
 *
 * @param rows - The rows, or the two a real direct sowing produces.
 * @param columns - Which way the split leans, or the way the task detail leans.
 */
async function drawTable(
  rows: readonly TableFigure[] = ROWS,
  columns: FigureColumns = 'answerLed',
): Promise<void> {
  await render(
    <ThemeProvider>
      <FiguresTable columns={columns} rows={rows} />
    </ThemeProvider>,
  );
}

describe('the figures table', () => {
  it('names each figure and answers it', async () => {
    await drawTable();

    expect(screen.getByText('How deep')).toBeTruthy();
    expect(screen.getByText(DEPTH)).toBeTruthy();
  });

  it('rules a hairline under every row and draws no vertical', async () => {
    await drawTable();

    const row = drawn(screen.getByText('How deep').parent, 'figures row');
    expect(styleOf(row)).toMatchObject({
      borderBottomWidth: tokens.border.hairline,
      borderBottomColor: color('border.hairline', 'light'),
    });
    expect(styleOf(row)['borderRightWidth']).toBeUndefined();
  });

  it('brings the figure up the ink ramp and leaves the name below it', async () => {
    // The treatment the shared stylesheet gives a bold figure inside its own
    // prose: the ink comes up and the step stays where it is.
    await drawTable();

    expect(styleOf(screen.getByText(DEPTH))['color']).toBe(color('text.primary', 'light'));
    expect(styleOf(screen.getByText('How deep'))['color']).toBe(color('text.secondary', 'light'));
  });

  it('keeps the qualifier inside the answer, so the two wrap as one phrase', async () => {
    // One `Text` holding both runs, rather than two beside each other, which is
    // what stops the comma ending up alone on a line of its own.
    await drawTable();

    const cell = drawn(screen.getByText(QUALIFIER).parent, 'answer cell');

    expect(cell).toBe(drawn(screen.getByText(SPACING).parent, 'answer cell'));
  });

  it('writes the qualifier in the row ink, so a condition never reads as the number', async () => {
    // The run itself carries no colour: it takes the answer cell's own ink, and
    // the measurement beside it is the only thing that steps up out of it.
    await drawTable();

    const cell = drawn(screen.getByText(QUALIFIER).parent, 'answer cell');

    expect(styleOf(screen.getByText(QUALIFIER))['color']).toBeUndefined();
    expect(styleOf(cell)['color']).toBe(color('text.secondary', 'light'));
  });

  it('draws nothing at all when the record answered none of the questions', async () => {
    await drawTable([]);

    expect(screen.queryByText('How deep')).toBeNull();
  });
});

describe('how the two columns share a row', () => {
  it('gives the figure the larger share where the answers are the long half', async () => {
    await drawTable(ROWS, 'answerLed');

    const name = styleOf(screen.getByText('How deep'));
    const answer = styleOf(drawn(screen.getByText(DEPTH).parent, 'answer cell'));

    expect(Number(answer['flexGrow'])).toBeGreaterThan(Number(name['flexGrow']));
  });

  it('turns that around where the names are', async () => {
    await drawTable(ROWS, 'nameLed');

    const name = styleOf(screen.getByText('How deep'));
    const answer = styleOf(drawn(screen.getByText(DEPTH).parent, 'answer cell'));

    expect(Number(name['flexGrow'])).toBeGreaterThan(Number(answer['flexGrow']));
  });

  it('gives them a share each where the card draws two columns of one width', async () => {
    // The read-back's own card. See `COLUMNS`.
    await drawTable(ROWS, 'even');

    const name = styleOf(screen.getByText('How deep'));
    const answer = styleOf(drawn(screen.getByText(DEPTH).parent, 'answer cell'));

    expect(answer['flexGrow']).toBe(name['flexGrow']);
  });
});
