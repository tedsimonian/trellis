import { fireEvent, render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ForecastDay } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { weatherLine } from '../day/copy';
import { METRIC } from '../day/season.test-helper';
import { SEASON_CONTROL_LABEL } from '../season/copy';
import { ThemeProvider } from '../theme';
import {
  DAY_BAR_DATE_MEASURE_ID,
  DAY_BAR_ID,
  DAY_BAR_MIN_HEIGHT,
  DAY_BAR_WEATHER_MEASURE_ID,
  DateHeader,
} from './date-header';
import { DayCount, DayProgress } from './day-progress';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';

/**
 * The two rows above the stage, proved against the shape the design system
 * draws them in.
 *
 * The header was two rows here until 2026-08-11, with the weather on a line of
 * its own under the date. `.day .bar` is one row and always was, and the ringed
 * control is a ring rather than a word precisely so the row can hold three
 * things. The count line under the progress row is the other correction the
 * captain marked the same day: it sat too close to the card beneath it.
 *
 * **The second row is why this file mounts the component at all.** The
 * arithmetic behind it is pure and `day/day-bar.test.ts` covers every figure the
 * card measured; what no pure module can express is that the bar asks the
 * platform for three widths, that a hidden pair of boxes is what answers, and
 * that the two arrangements are drawn from that answer. A test is the platform
 * here: it sends the widths a 360dp handset would report and reads back which
 * shape came out.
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

/** The day the header is drawn for, and the date it writes out. */
const DATE = '2026-08-12';
const LONG_DATE = longDate(DATE);

/** A mild forecast row, which is what the weather beside the date reads off. */
const MILD: ForecastDay = {
  date: DATE,
  temperature_min_c: 14,
  temperature_max_c: 24,
  precipitation_mm: 0,
  precipitation_probability: 0.1,
  soil_temperature_c: null,
  sunshine_fraction: null,
  // Null because no rule reads either yet: the two came back so a threshold
  // can be derived from recordings, and deriving one is a design decision.
  wind_speed_max_kmh: null,
  reference_evapotranspiration_mm: null,
  frost_probability: 0,
  frost_band: 'none',
  temperature_min_source: 'multi_model_median',
  temperature_max_source: 'multi_model_median',
  frost_probability_resolution: 'multi_model',
  frost_member_count: 4,
};

/** A freezing night, which is the weather line long enough to want its own row. */
const FROSTY: ForecastDay = { ...MILD, temperature_min_c: -2, temperature_max_c: 4 };

/**
 * The sentence that day writes, read off the copy rather than retyped.
 *
 * A retyped one would carry a unit the gardener chooses, and the point of the
 * assertion is that every word survives rather than which words they are.
 */
const FROST_SENTENCE = weatherLine(FROSTY, METRIC).sentence;

/**
 * The block a 360dp handset leaves the bar, which is the width every figure on
 * `component-surfaces.html` is measured in.
 */
const BLOCK_AT_THE_FLOOR = 320;

/** What the card measures its own date at, and the two weather shapes beside it. */
const DATE_WIDTH = 122.31;
const SKY_WORD_WIDTH = 83.28;
const FROST_SENTENCE_WIDTH = 156.5;

/** The widest block the bar is ever drawn in, since the container caps at 412. */
const BLOCK_AT_THE_WIDEST = 372;

/** Draws the header for a day, with or without a forecast row. */
async function drawHeader(weather: ForecastDay | null): Promise<void> {
  await render(
    <ThemeProvider>
      <DateHeader date={DATE} onOpenSeason={() => undefined} units={METRIC} weather={weather} />
    </ThemeProvider>,
  );
}

/** One layout event, in the shape the platform sends it. */
function measured(width: number): { nativeEvent: { layout: Record<string, number> } } {
  return { nativeEvent: { layout: { width, height: 0, x: 0, y: 0 } } };
}

/** A box the queries cannot see, because the bar hides both of the measured pair. */
function hidden(testID: string): Drawn {
  return screen.getByTestId(testID, { includeHiddenElements: true });
}

/**
 * Be the platform: report the block, then what each of the two strings set at.
 *
 * @param date - What the date measures, in dp.
 * @param weather - What the weather measures, in dp, glyph included.
 */
async function layOutBar(date: number, weather: number): Promise<void> {
  await layOutBlock(BLOCK_AT_THE_FLOOR);
  await fireEvent(hidden(DAY_BAR_DATE_MEASURE_ID), 'layout', measured(date));
  await fireEvent(hidden(DAY_BAR_WEATHER_MEASURE_ID), 'layout', measured(weather));
}

/**
 * Report the block on its own, which is what a fold or a rotation moves.
 *
 * @param block - What the bar is drawn in, in dp.
 */
async function layOutBlock(block: number): Promise<void> {
  await fireEvent(screen.getByTestId(DAY_BAR_ID), 'layout', measured(block));
}

/** The date as the gardener reads it, rather than the copy the bar measures. */
function shownDate(): Drawn {
  return screen.getByText(LONG_DATE);
}

describe('the day bar is one row where the two strings fit it', () => {
  it('puts the date, the weather and the way to the season on one line', async () => {
    await drawHeader(MILD);
    await layOutBar(DATE_WIDTH, SKY_WORD_WIDTH);

    const row = drawn(shownDate().parent, 'day bar');

    expect(styleOf(row)).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: DAY_BAR_MIN_HEIGHT,
    });
    expect(row.props['testID']).toBe(DAY_BAR_ID);
  });

  it('keeps the ringed control at the end of the row', async () => {
    await drawHeader(MILD);
    await layOutBar(DATE_WIDTH, SKY_WORD_WIDTH);

    const row = drawn(shownDate().parent, 'day bar');
    const control = screen.getByRole('button', { name: SEASON_CONTROL_LABEL });

    expect(row.children[row.children.length - 1]).toBe(control);
  });

  it('holds the row open on a day the recording says nothing about', async () => {
    // The box that pushes the ring right is drawn whether or not there is a line
    // in it, so the header does not reflow between one day and the next.
    await drawHeader(null);
    await layOutBar(DATE_WIDTH, 0);

    const row = drawn(shownDate().parent, 'day bar');

    expect(row.props['testID']).toBe(DAY_BAR_ID);
    expect(screen.getByRole('button', { name: SEASON_CONTROL_LABEL })).toBeTruthy();
  });

  it('gives the date its step and lets the weather give way instead', async () => {
    await drawHeader(MILD);
    await layOutBar(DATE_WIDTH, SKY_WORD_WIDTH);

    expect(styleOf(shownDate())['flexShrink']).toBe(0);
  });
});

describe('the day bar takes a second row where they will not', () => {
  it('puts the frost sentence under the date at the narrowest width there is', async () => {
    // 122.31 and 156.50 with the 36dp control and its two 8dp gaps is 330.81 of
    // a 320dp block, which the card draws as its second specimen.
    await drawHeader(FROSTY);
    await layOutBar(DATE_WIDTH, FROST_SENTENCE_WIDTH);

    const column = drawn(shownDate().parent, 'stacked column');

    expect(styleOf(column)['gap']).toBe(2);
    expect(drawn(column.parent, 'day bar').props['testID']).toBe(DAY_BAR_ID);
  });

  it('keeps every word of it rather than shortening anything', async () => {
    await drawHeader(FROSTY);
    await layOutBar(DATE_WIDTH, FROST_SENTENCE_WIDTH);

    expect(screen.getByText(FROST_SENTENCE)).toBeTruthy();
    expect(shownDate()).toBeTruthy();
  });

  it('starts the second line on the same left edge as the date', async () => {
    // `.day .bar.stacked .wx` drops the auto margin that held the weather
    // against the control, so the pair share one left edge.
    await drawHeader(FROSTY);
    await layOutBar(DATE_WIDTH, FROST_SENTENCE_WIDTH);

    const line = drawn(screen.getByText(FROST_SENTENCE).parent, 'frost line');
    const box = drawn(line.parent, 'weather box');

    expect(styleOf(box)['alignItems']).toBe('flex-start');
  });

  it('leaves the season control exactly where it was', async () => {
    await drawHeader(FROSTY);
    await layOutBar(DATE_WIDTH, FROST_SENTENCE_WIDTH);

    const bar = screen.getByTestId(DAY_BAR_ID);
    const control = screen.getByRole('button', { name: SEASON_CONTROL_LABEL });

    expect(bar.children[bar.children.length - 1]).toBe(control);
    expect(styleOf(bar)['flexDirection']).toBe('row');
  });

  it('goes back to one row on the same day read at a wider block', async () => {
    // The arrangement follows the measurement rather than latching, which is
    // what a units change or a new date has to be able to move.
    await drawHeader(FROSTY);
    await layOutBar(DATE_WIDTH, FROST_SENTENCE_WIDTH);
    await layOutBlock(BLOCK_AT_THE_WIDEST);

    expect(drawn(shownDate().parent, 'day bar').props['testID']).toBe(DAY_BAR_ID);
  });
});

describe('the count line under the progress row', () => {
  it('stands clear of the card below it, at the step above the stage own gap', async () => {
    // The captain's correction of 2026-08-11: the gap between the line and the
    // card was too small. It is a named step rather than the prototype's ten.
    await render(
      <ThemeProvider>
        <DayProgress segments={[{ kind: 'waiting' }]} />
        <DayCount label="The first of three" />
      </ThemeProvider>,
    );

    expect(styleOf(screen.getByText('The first of three'))['paddingBottom']).toBe(tokens.space.lg);
  });

  it('starts on the same gutter every other thing on the screen starts on', async () => {
    await render(
      <ThemeProvider>
        <DayCount label="The only one today" />
      </ThemeProvider>,
    );

    expect(styleOf(screen.getByText('The only one today'))['paddingHorizontal']).toBe(
      tokens.layout.screenGutter,
    );
  });
});
