import { render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ForecastDay } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { longDate } from '../day/calendar';
import { METRIC } from '../day/season.test-helper';
import { SEASON_CONTROL_LABEL } from '../season/copy';
import { ThemeProvider } from '../theme';
import { DAY_BAR_MIN_HEIGHT, DateHeader } from './date-header';
import { DayCount, DayProgress } from './day-progress';
import { drawn, styleOf } from './drawn.test-helper';

/**
 * The two rows above the stage, proved against the shape the design system
 * draws them in.
 *
 * The header was two rows here until 2026-08-11, with the weather on a line of
 * its own under the date. `.day .bar` is one row and always was, and the ringed
 * control is a ring rather than a word precisely so the row can hold three
 * things. The count line under the progress row is the other correction the
 * captain marked the same day: it sat too close to the card beneath it.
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
  frost_probability_resolution: 'multi_model',
  frost_member_count: 4,
};

/** Draws the header for a day, with or without a forecast row. */
async function drawHeader(weather: ForecastDay | null): Promise<void> {
  await render(
    <ThemeProvider>
      <DateHeader date={DATE} onOpenSeason={() => undefined} units={METRIC} weather={weather} />
    </ThemeProvider>,
  );
}

describe('the day bar is one row', () => {
  it('puts the date, the weather and the way to the season on one line', async () => {
    await drawHeader(MILD);

    const row = drawn(screen.getByText(LONG_DATE).parent, 'day bar');

    expect(styleOf(row)).toMatchObject({
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: DAY_BAR_MIN_HEIGHT,
    });
    expect(row.children).toHaveLength(3);
  });

  it('keeps the ringed control at the end of the row', async () => {
    await drawHeader(MILD);

    const row = drawn(screen.getByText(LONG_DATE).parent, 'day bar');
    const control = screen.getByRole('button', { name: SEASON_CONTROL_LABEL });

    expect(row.children[row.children.length - 1]).toBe(control);
  });

  it('holds the row open on a day the recording says nothing about', async () => {
    // The box that pushes the ring right is drawn whether or not there is a line
    // in it, so the header does not reflow between one day and the next.
    await drawHeader(null);

    const row = drawn(screen.getByText(LONG_DATE).parent, 'day bar');

    expect(row.children).toHaveLength(3);
    expect(screen.getByRole('button', { name: SEASON_CONTROL_LABEL })).toBeTruthy();
  });

  it('gives the date its step and lets the weather give way instead', async () => {
    // A long frost sentence wraps rather than pushing the control off the
    // screen, and the date never shrinks to make room for it.
    await drawHeader(MILD);

    expect(styleOf(screen.getByText(LONG_DATE))['flexShrink']).toBe(0);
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
