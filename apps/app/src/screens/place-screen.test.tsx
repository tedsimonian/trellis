import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING } from '../day/copy';
import { loadSeason } from '../day/season';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { styleOf } from '../ui/drawn.test-helper';
import { cityOf, type AccountCity } from '../you/city';
import { BACK_TO_YOU, CHANGE_MY_CITY, PLACE_TITLE, couldNotSaveCity, zoneLine } from '../you/copy';
import { PlaceScreen } from './place-screen';

/**
 * The city screen, held to `screens-your-city.html` and to the design system.
 *
 * The card draws the city at its own display step and an outlined control under
 * it, and since the captain's playtest of 3 September 2026 that and the zone are
 * the whole screen: what a city is for, which map named the zone, both frost
 * bands, the derivation note, the terrain guard and the provenance disclosure
 * all went. So this file counts what is drawn as well as reading it, because the
 * thing worth guarding on a screen cut back to three is a fourth thing quietly
 * returning. `place.test.ts` proves what it says.
 *
 * Both palettes, because the ink swaps ends between them.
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
      <PlaceScreen city={city} onBack={onBack} onChange={onChange} saveFailed={saveFailed} />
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

  it('states the zone as a bare figure under it, at the step a fact takes', async () => {
    const city = seededCity();
    await draw(scheme, city);

    expect(styleOf(screen.getByText(zoneLine(city.climate.hardiness_zone)))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
    });
  });
});

/**
 * How many sentences the screen states: the title in the bar, the city, the
 * zone, and the label on the control.
 *
 * Counted because the captain asked for a screen with nothing else on it, and a
 * sentence added back is exactly the thing that would not otherwise fail.
 */
const SENTENCES_ON_THE_SCREEN = 4;

describe('what the screen says', () => {
  it('states the city, the zone and the control, and nothing else at all', async () => {
    const city = seededCity();
    await draw('light', city);

    expect(screen.getAllByText(/.+/u).map((line) => String(line.props['children']))).toEqual([
      PLACE_TITLE,
      city.location.label,
      zoneLine(city.climate.hardiness_zone),
      CHANGE_MY_CITY,
    ]);
    expect(screen.getAllByText(/.+/u)).toHaveLength(SENTENCES_ON_THE_SCREEN);
  });

  it('leads back to the You tab from the one glyph in its bar', async () => {
    const back = vi.fn();
    await draw('light', seededCity(), back);

    await userEvent.press(screen.getByLabelText(BACK_TO_YOU));

    expect(back).toHaveBeenCalledTimes(1);
  });

  it('offers the way to change the city', async () => {
    const change = vi.fn();
    await draw('light', seededCity(), () => undefined, change);

    await userEvent.press(screen.getByRole('button', { name: CHANGE_MY_CITY }));

    expect(change).toHaveBeenCalledTimes(1);
  });
});

/**
 * How many controls the screen carries: the way back and the way to change the
 * city.
 *
 * Counted so that the failure card cannot quietly grow one of its own: it offers
 * no retry, because the control under it already is one.
 */
const CONTROLS_ON_THE_SCREEN = 2;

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
