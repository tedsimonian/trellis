import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { formatMeasurement } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { figureRange } from '../day/copy';
import type { FigureRow } from '../day/detail';
import { METRIC } from '../day/season.test-helper';
import { ThemeProvider } from '../theme';
import { drawn, styleOf } from './drawn.test-helper';
import { FiguresTable, type FigureColumns } from './figures-table';

/**
 * The figures table, proved to state a figure the way the design system does.
 *
 * Two columns, a hairline under each row, and nothing else. The one part worth a
 * test beyond that is the qualifier: it belongs to the figure it follows, so it
 * has to be inside the same run of text rather than beside it, or a comma ends
 * up alone on a line.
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

/** The rows a direct sowing of a real crop produces, as `day/detail.ts` writes them. */
const ROWS: readonly FigureRow[] = [
  { question: 'How deep', figure: DEPTH, qualifier: null },
  { question: 'Thin to', figure: SPACING, qualifier: WHEN_TO_THIN },
];

/**
 * Draws the table.
 *
 * @param rows - The rows, or the two a real direct sowing produces.
 * @param columns - Which way the split leans, or the way the task detail leans.
 */
async function drawTable(
  rows: readonly FigureRow[] = ROWS,
  columns: FigureColumns = 'figureLed',
): Promise<void> {
  await render(
    <ThemeProvider>
      <FiguresTable columns={columns} rows={rows} />
    </ThemeProvider>,
  );
}

describe('the figures table', () => {
  it('asks each question and answers it', async () => {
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

  it('brings the figure up the ink ramp and leaves the question below it', async () => {
    // The treatment the shared stylesheet gives a bold figure inside its own
    // prose: the ink comes up and the step stays where it is.
    await drawTable();

    expect(styleOf(screen.getByText(DEPTH))['color']).toBe(color('text.primary', 'light'));
    expect(styleOf(screen.getByText('How deep'))['color']).toBe(color('text.secondary', 'light'));
  });

  it('keeps the qualifier inside the figure, so the two wrap as one phrase', async () => {
    await drawTable();

    const qualifier = screen.getByText(`, ${WHEN_TO_THIN}`);

    expect(drawn(qualifier.parent, 'figure').props['children']).toContain(SPACING);
  });

  it('writes the qualifier in the row ink, so a condition never reads as the number', async () => {
    await drawTable();

    expect(styleOf(screen.getByText(`, ${WHEN_TO_THIN}`))['color']).toBe(
      color('text.secondary', 'light'),
    );
  });

  it('draws nothing at all when the record answered none of the questions', async () => {
    await drawTable([]);

    expect(screen.queryByText('How deep')).toBeNull();
  });
});

describe('how the two columns share a row', () => {
  it('gives the figure the larger share where the answers are the long half', async () => {
    await drawTable(ROWS, 'figureLed');

    const question = styleOf(screen.getByText('How deep'));
    const figure = styleOf(drawn(screen.getByText(DEPTH).parent, 'figure cell'));

    expect(Number(figure['flexGrow'])).toBeGreaterThan(Number(question['flexGrow']));
  });

  it('turns that around where the questions are', async () => {
    await drawTable(ROWS, 'questionLed');

    const question = styleOf(screen.getByText('How deep'));
    const figure = styleOf(drawn(screen.getByText(DEPTH).parent, 'figure cell'));

    expect(Number(question['flexGrow'])).toBeGreaterThan(Number(figure['flexGrow']));
  });
});
