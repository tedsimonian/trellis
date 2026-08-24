import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason, type Season } from '../day/season';
import { METRIC } from '../day/season.test-helper';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, styleOf } from '../ui/drawn.test-helper';
import { SeasonContextForTests } from '../use-season';
import {
  BACK_TO_YOU,
  HIDE_WHERE_THESE_COME_FROM,
  PLACE_TITLE,
  WHAT_THE_RECORD_SAYS,
  WHERE_THESE_COME_FROM,
  YOUR_GARDEN_IS_IN,
  zoneLine,
} from '../you/copy';
import { PlaceScreen } from './place-screen';

/**
 * The place screen, held to the design system rather than to a card of its own.
 *
 * There is no card for this screen and no prototype drawing of it, so what is
 * proved here is that every piece of it is a piece the system already draws:
 * the app bar the account screen carries, the give-back's kicker and serif
 * place, the panel title the task detail view sets over its own table, and the
 * disclosure that opens the provenance. `place.test.ts` proves what it says.
 *
 * Both palettes, because the band and the muted ink swap ends between them.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen in a palette it
 * names.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because every colour on this screen swaps ends between them. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the terrain guard says where a cell's own two hardiness figures disagree. */
const GUARDED = 'Frost dates here are less certain than usual.';

/**
 * Draws the screen over a season.
 *
 * @param scheme - The palette to draw it in.
 * @param season - The season under it, or the seeded one.
 * @param onBack - The way back to the You tab.
 */
async function draw(
  scheme: ColorScheme,
  season: Season = loadSeason(),
  onBack: () => void = () => undefined,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SeasonContextForTests.Provider
        value={{
          season,
          reading: false,
          plant: () => undefined,
          setPurpose: () => undefined,
          setSpaceName: () => undefined,
          setContainerLabel: () => undefined,
          setCount: () => undefined,
          addPlanting: () => undefined,
          sow: () => undefined,
          stock: () => undefined,
          setSupplyMark: () => undefined,
          observe: () => undefined,
          work: () => undefined,
          settle: () => undefined,
          pick: () => undefined,
          water: () => undefined,
          shade: () => undefined,
          grow: () => undefined,
          addSpace: () => undefined,
          refreshForecast: () => undefined,
          remove: () => undefined,
          sayPlanMoved: () => undefined,
          saveFailed: false,
        }}
      >
        {/* Metric, because the conversion itself is proved in `place.test.ts`
            against both settings and this file is about the drawing. */}
        <PlaceScreen onBack={onBack} units={METRIC} />
      </SeasonContextForTests.Provider>
    </ThemeProvider>,
  );
}

describe.each(SCHEMES)('the shape of the screen, in %s', (scheme) => {
  it('carries the screen’s title in the app bar, set in the bundled serif', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(PLACE_TITLE))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });

  it('sets the place itself in the serif, at the step onboarding’s give-back sets it', async () => {
    const season = loadSeason();
    await draw(scheme, season);

    expect(styleOf(screen.getByText(season.spaces[0].location.label))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
    });
  });

  it('sets the kicker over it at the muted label step', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(YOUR_GARDEN_IS_IN))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.label.size,
    });
  });

  it('sets the legend over the table at the muted small-label step', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(WHAT_THE_RECORD_SAYS))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.labelSmall.size,
    });
  });
});

describe('what the screen says without being opened', () => {
  it('states the zone and which map named it', async () => {
    const season = loadSeason();
    await draw('light', season);

    expect(screen.getByText(zoneLine(season.climate.hardiness_zone))).toBeTruthy();
  });

  it('keeps the provenance closed, and opens it on a press', async () => {
    await draw('light');

    expect(screen.queryByText(HIDE_WHERE_THESE_COME_FROM)).toBeNull();

    await userEvent.press(screen.getByRole('button', { name: WHERE_THESE_COME_FROM }));

    expect(screen.getByText(HIDE_WHERE_THESE_COME_FROM)).toBeTruthy();
  });

  it('leads back to the You tab from the one glyph in its bar', async () => {
    const back = vi.fn();
    await draw('light', loadSeason(), back);

    await userEvent.press(screen.getByLabelText(BACK_TO_YOU));

    expect(back).toHaveBeenCalledTimes(1);
  });
});

describe.each(SCHEMES)('the terrain guard, in %s', (scheme) => {
  it('draws no band at all where the dates need no warning', async () => {
    await draw(scheme, { ...loadSeason(), climateWarning: null });

    expect(screen.queryByText(GUARDED)).toBeNull();
  });

  it('states the warning in the tone the system gives a figure it is less sure of', async () => {
    await draw(scheme, { ...loadSeason(), climateWarning: GUARDED });

    const sentence = screen.getByText(GUARDED);
    const band = drawn(sentence.parent, 'band around the terrain warning');

    expect(styleOf(sentence)).toMatchObject({ color: color('status.due.ink', scheme) });
    expect(styleOf(band)).toMatchObject({
      backgroundColor: color('status.due.surface', scheme),
      borderColor: color('status.due.line', scheme),
    });
  });
});
