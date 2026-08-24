import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING } from '../day/copy';
import { loadSeason } from '../day/season';
import { METRIC } from '../day/season.test-helper';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, styleOf } from '../ui/drawn.test-helper';
import { cityOf, type AccountCity } from '../you/city';
import {
  BACK_TO_YOU,
  CHANGE_MY_CITY,
  HIDE_WHERE_THESE_COME_FROM,
  PLACE_TITLE,
  WHAT_A_CITY_PLANS,
  WHAT_THE_RECORD_SAYS,
  WHERE_THESE_COME_FROM,
  bedsKeepTheirCity,
  couldNotSaveCity,
  zoneLine,
} from '../you/copy';
import { PlaceScreen } from './place-screen';

/**
 * The city screen, held to `screens-your-city.html` and to the design system.
 *
 * The card draws the city at its own display step over the line that says what
 * the city is for, an outlined control, and the sentence at the foot that is
 * read instead of a confirmation. The rest is what the system already draws:
 * the app bar the account screen carries, the panel title the task detail view
 * sets over its own table, and the disclosure that opens the provenance.
 * `place.test.ts` proves what it says.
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

/** How many beds the foot sentence counts, where a test does not care which. */
const ONE_BED = 1;

/** The city the seeded garden is in, which is what the screen opens on. */
function seededCity(): AccountCity {
  return cityOf(loadSeason(), null);
}

/**
 * Draws the screen over a city.
 *
 * @param scheme - The palette to draw it in.
 * @param city - The city under it, or the seeded garden's own.
 * @param onBack - The way back to the You tab.
 * @param onChange - The way to the location question.
 * @param saveFailed - Whether the last change was refused by the device.
 */
async function draw(
  scheme: ColorScheme,
  city: AccountCity = seededCity(),
  onBack: () => void = () => undefined,
  onChange: () => void = () => undefined,
  saveFailed = false,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      {/* Metric, because the conversion itself is proved in `place.test.ts`
          against both settings and this file is about the drawing. */}
      <PlaceScreen
        beds={ONE_BED}
        city={city}
        onBack={onBack}
        onChange={onChange}
        saveFailed={saveFailed}
        units={METRIC}
      />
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

  it('sets the city itself in the serif, at the step the card sets it', async () => {
    const city = seededCity();
    await draw(scheme, city);

    expect(styleOf(screen.getByText(city.location.label))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayHeader.size,
    });
  });

  it('says what the city is for straight under it, at the card’s own step', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(WHAT_A_CITY_PLANS))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyLarge.size,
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
    const city = seededCity();
    await draw('light', city);

    expect(screen.getByText(zoneLine(city.climate.hardiness_zone))).toBeTruthy();
  });

  it('keeps the provenance closed, and opens it on a press', async () => {
    await draw('light');

    expect(screen.queryByText(HIDE_WHERE_THESE_COME_FROM)).toBeNull();

    await userEvent.press(screen.getByRole('button', { name: WHERE_THESE_COME_FROM }));

    expect(screen.getByText(HIDE_WHERE_THESE_COME_FROM)).toBeTruthy();
  });

  it('leads back to the You tab from the one glyph in its bar', async () => {
    const back = vi.fn();
    await draw('light', seededCity(), back);

    await userEvent.press(screen.getByLabelText(BACK_TO_YOU));

    expect(back).toHaveBeenCalledTimes(1);
  });

  it('offers the way to change the city, and says what a change would reach', async () => {
    const change = vi.fn();
    const city = seededCity();
    await draw('light', city, () => undefined, change);

    expect(screen.getByText(bedsKeepTheirCity(ONE_BED, city.location.label))).toBeTruthy();

    await userEvent.press(screen.getByRole('button', { name: CHANGE_MY_CITY }));

    expect(change).toHaveBeenCalledTimes(1);
  });
});

describe.each(SCHEMES)('the terrain guard, in %s', (scheme) => {
  it('draws no band at all where the dates need no warning', async () => {
    await draw(scheme, { ...seededCity(), climateWarning: null });

    expect(screen.queryByText(GUARDED)).toBeNull();
  });

  it('states the warning in the tone the system gives a figure it is less sure of', async () => {
    await draw(scheme, { ...seededCity(), climateWarning: GUARDED });

    const sentence = screen.getByText(GUARDED);
    const band = drawn(sentence.parent, 'band around the terrain warning');

    expect(styleOf(sentence)).toMatchObject({ color: color('status.due.ink', scheme) });
    expect(styleOf(band)).toMatchObject({
      backgroundColor: color('status.due.surface', scheme),
      borderColor: color('status.due.line', scheme),
    });
  });
});

/**
 * How many controls the screen carries: the way back, the disclosure over the
 * source note, and the way to change the city.
 *
 * Counted so that the failure card cannot quietly grow one of its own: it offers
 * no retry, because the control under it already is one.
 */
const CONTROLS_ON_THE_SCREEN = 3;

describe('a change the device would not keep', () => {
  it('says nothing at all where the last change was kept', async () => {
    await draw('light');

    expect(screen.queryByText(FAILED_HEADING)).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(CONTROLS_ON_THE_SCREEN);
  });

  it('names the city that still stands, over the control that is the retry', async () => {
    const city = seededCity();
    await draw(
      'light',
      city,
      () => undefined,
      () => undefined,
      true,
    );

    // The city has not moved, because nothing is stated until it is stored, and
    // the sentence names what a new bed is still planned against.
    expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    expect(screen.getByText(couldNotSaveCity(city.location.label))).toBeTruthy();
    expect(screen.getByText(city.location.label)).toBeTruthy();

    // No control of its own: the one under it is the way to try again, and the
    // card adds nothing beside it.
    expect(screen.getByRole('button', { name: CHANGE_MY_CITY })).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(CONTROLS_ON_THE_SCREEN);
  });
});
