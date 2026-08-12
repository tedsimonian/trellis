import type { Session } from '@supabase/supabase-js';
import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { TemperatureUnit, UnitSystem } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { SeededSeasonProvider } from '../use-season.test-helper';
import { styleOf } from '../ui/drawn.test-helper';
import type { UnitPreferencesHandle } from '../use-unit-preferences';
import {
  ACCOUNT,
  HOW_I_REACH_YOU,
  MANAGE_SPACES,
  MEASUREMENTS,
  SIGN_OUT,
  TEMPERATURE,
  THEME,
  THE_APP,
  YOUR_GARDEN,
  YOU_TITLE,
  digestCaption,
  digestLine,
} from '../you/copy';
import { loadReach } from '../you/reach';
import { YouScreen } from './you-screen';

/**
 * The You tab, held to `component-surfaces.html` and to the prototype that draws
 * from it.
 *
 * The screen was a centred block of three rows and a button until this file
 * existed. What it is now is a scrolling list under an app bar, in the three
 * labelled groups the card draws, and what this file watches is that the three
 * settings rows still do exactly what they did.
 *
 * **The way out is not on this screen and this file proves that too.**
 * `component-sign-out.html` moved it onto the Account screen the account row
 * opens, so the last row of the third group is a way through rather than a
 * statement, and there is no control at the foot of the list.
 * `account-screen.test.tsx` is where the control itself is held to the card.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the theme row was told to become, so a press can be read back. */
const chosen = vi.hoisted<{ value: string | null }>(() => ({ value: null }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen in a palette it
 * names, and what lets the theme row's own press be read back.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: (value: string) => {
      chosen.value = value;
    },
  }),
}));

/** Both palettes, because a colour is the half of this the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** The address the account row states. */
const ADDRESS = 'gardener@trellis.invalid';

/** A signed-in session, narrowed to the one field this screen reads. */
const SESSION = {
  user: { email: ADDRESS, app_metadata: { provider: 'google' } },
} as unknown as Session;

/**
 * The two unit settings, with their setters recorded.
 *
 * @param length - The length system the rows open on.
 * @param temperature - The temperature scale they open on.
 * @returns The handle, and what each setter was last given.
 */
function unitsHandle(
  length: UnitSystem = 'metric',
  temperature: TemperatureUnit = 'celsius',
): { handle: UnitPreferencesHandle; set: { length: string | null; temperature: string | null } } {
  const set: { length: string | null; temperature: string | null } = {
    length: null,
    temperature: null,
  };
  return {
    handle: {
      preferences: { length, temperature },
      ready: true,
      setLength: (value) => {
        set.length = value;
      },
      setTemperature: (value) => {
        set.temperature = value;
      },
    },
    set,
  };
}

/**
 * Draws the screen.
 *
 * @param scheme - The palette to draw it in.
 * @param units - The two unit settings, or the metric defaults.
 * @param leads - Where each of the three rows that lead somewhere goes.
 */
async function draw(
  scheme: ColorScheme,
  units: UnitPreferencesHandle = unitsHandle().handle,
  leads: {
    readonly place?: () => void;
    readonly garden?: () => void;
    readonly account?: () => void;
  } = {},
): Promise<void> {
  palette.scheme = scheme;
  chosen.value = null;
  await render(
    <ThemeProvider>
      <SeededSeasonProvider>
        <YouScreen
          onOpenAccount={leads.account ?? (() => undefined)}
          onOpenGarden={leads.garden ?? (() => undefined)}
          onOpenPlace={leads.place ?? (() => undefined)}
          session={SESSION}
          units={units}
        />
      </SeededSeasonProvider>
    </ThemeProvider>,
  );
}

describe.each(SCHEMES)('the shape of the screen, in %s', (scheme) => {
  it('carries the screen’s title in the app bar, set in the bundled serif', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(YOU_TITLE))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });

  it('draws the three groups the design system labels, and no fourth', async () => {
    await draw(scheme);

    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(HOW_I_REACH_YOU)).toBeTruthy();
    expect(screen.getByText(THE_APP)).toBeTruthy();
    // The account is the last row of "The app", which is how both the card and
    // the prototype draw it. A kicker of its own would be product voice the
    // design system does not define.
    expect(screen.getByText(ACCOUNT)).toBeTruthy();
    expect(screen.queryByText(ACCOUNT.toUpperCase())).toBeNull();
  });

  it('states what the account says about being reached, rather than a written-down hour', async () => {
    await draw(scheme);

    expect(screen.getByText(digestLine(loadReach()))).toBeTruthy();
    expect(screen.getByText(digestCaption(loadReach()))).toBeTruthy();
  });

  it('states the address that is signed in, under the account row’s own name', async () => {
    await draw(scheme);

    expect(screen.getByText(ADDRESS)).toBeTruthy();
  });
});

describe('what leads somewhere, and what does not', () => {
  it('opens the Garden tab from the row that counts the spaces', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { garden: opened });

    await userEvent.press(screen.getByRole('button', { name: new RegExp(MANAGE_SPACES, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('opens the account from the row that names it', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { account: opened });

    await userEvent.press(screen.getByRole('button', { name: new RegExp(ADDRESS, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('opens the place from the row that states the zone', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { place: opened });

    await userEvent.press(screen.getByRole('button', { name: /^Zone /u }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('leaves the digest as a statement, not as a button', async () => {
    await draw('light');

    // One row, one destination that is not built: switching the daily message
    // off and moving its hour is the stored preference the digest slice owns.
    // The chevron follows the destination, so the row is not a button and
    // carries no mark promising one. It becomes one on the day that lands.
    const names = screen
      .getAllByRole('button')
      .map((control) => String(control.props['accessibilityLabel'] ?? ''));

    expect(names.some((name) => name.includes('message a day'))).toBe(false);
  });

  it('carries no way out of its own, because the account screen holds it', async () => {
    await draw('light');

    // The control stood at the foot of this list until 2026-08-12. It is one
    // press away now, behind the row that names the account, and a session
    // ending control in a list a gardener scrolls past on the way to the theme
    // is exactly what the card moved it off.
    expect(screen.queryByText(SIGN_OUT)).toBeNull();
  });
});

describe('the three settings rows, which must do exactly what they did before', () => {
  it('states each answer in words rather than carrying a switch', async () => {
    await draw('light', unitsHandle('imperial', 'fahrenheit').handle);

    expect(screen.getByRole('button', { name: `${THEME}, System` })).toBeTruthy();
    expect(screen.getByRole('button', { name: `${MEASUREMENTS}, Imperial` })).toBeTruthy();
    expect(screen.getByRole('button', { name: `${TEMPERATURE}, Fahrenheit` })).toBeTruthy();
  });

  it('moves the theme on to the next value', async () => {
    await draw('light');

    await userEvent.press(screen.getByRole('button', { name: `${THEME}, System` }));

    expect(chosen.value).toBe('light');
  });

  it('moves each unit setting on to the other one, and never the other setting', async () => {
    const units = unitsHandle('metric', 'celsius');
    await draw('light', units.handle);

    await userEvent.press(screen.getByRole('button', { name: `${MEASUREMENTS}, Metric` }));
    expect(units.set).toStrictEqual({ length: 'imperial', temperature: null });

    await userEvent.press(screen.getByRole('button', { name: `${TEMPERATURE}, Celsius` }));
    expect(units.set).toStrictEqual({ length: 'imperial', temperature: 'fahrenheit' });
  });

  it('says what the next press will do, for a screen reader', async () => {
    await draw('light');

    expect(
      screen.getByRole('button', { name: `${MEASUREMENTS}, Metric` }).props['accessibilityHint'],
    ).toBe('Changes it to Imperial');
  });

  it('holds the whole group back until device storage has been read', async () => {
    const units = unitsHandle();
    await draw('light', { ...units.handle, ready: false });

    // Whole or not at all: a row that arrived a moment after the ones beside it
    // would state a stored answer the gardener had already read as something
    // else. The two groups above it are known before any read and are drawn.
    expect(screen.queryByText(THE_APP)).toBeNull();
    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(HOW_I_REACH_YOU)).toBeTruthy();
  });
});
