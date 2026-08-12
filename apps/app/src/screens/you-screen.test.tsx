import type { Session } from '@supabase/supabase-js';
import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { TemperatureUnit, UnitSystem } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import type { SignOutOutcome } from '../sign-out';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { SeededSeasonProvider } from '../use-season.test-helper';
import { drawn, styleOf } from '../ui/drawn.test-helper';
import type { UnitPreferencesHandle } from '../use-unit-preferences';
import {
  ACCOUNT,
  HOW_I_REACH_YOU,
  MANAGE_SPACES,
  MEASUREMENTS,
  SIGNING_OUT,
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
 * labelled groups the card draws, and the two things most easily lost in that
 * move are what this file watches: the three settings rows must still do exactly
 * what they did, and the way out must still be reachable and must not have
 * turned into another row on the way.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * How the session ended, how many times it was asked to, and whether it is
 * allowed to finish.
 *
 * `hold` is what makes the mid-flight state observable at all. A sign-out that
 * resolves in the same tick as the press is over before anything can be read
 * off the screen, so the one case that matters here would pass whether the
 * control was shut or not.
 */
const session = vi.hoisted<{
  outcome: SignOutOutcome;
  calls: number;
  hold: boolean;
  release: (() => void) | null;
}>(() => ({ outcome: { kind: 'signed-out' }, calls: 0, hold: false, release: null }));

/**
 * Ending the session, replaced.
 *
 * `google-auth` reaches the native Google module, which cannot even be imported
 * off a device. The behaviour behind it is proved in `sign-out.test.ts` against
 * the two calls it makes; what this file needs is only that the control reaches
 * it and says what it answered.
 */
vi.mock('../google-auth', () => ({
  signOut: (): Promise<SignOutOutcome> => {
    session.calls += 1;
    if (!session.hold) return Promise.resolve(session.outcome);
    return new Promise<SignOutOutcome>((resolve) => {
      session.release = () => {
        resolve(session.outcome);
      };
    });
  },
}));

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

/** What a refused sign-out says, in the app's own first person. */
const WENT_WRONG = 'I could not sign you out.';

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
 * @param onOpenGarden - Where the row counting the spaces leads.
 */
async function draw(
  scheme: ColorScheme,
  units: UnitPreferencesHandle = unitsHandle().handle,
  onOpenGarden: () => void = () => undefined,
): Promise<void> {
  palette.scheme = scheme;
  chosen.value = null;
  session.calls = 0;
  session.outcome = { kind: 'signed-out' };
  session.hold = false;
  session.release = null;
  await render(
    <ThemeProvider>
      <SeededSeasonProvider>
        <YouScreen onOpenGarden={onOpenGarden} session={SESSION} units={units} />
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
    await draw('light', unitsHandle().handle, opened);

    await userEvent.press(screen.getByRole('button', { name: new RegExp(MANAGE_SPACES, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('leaves the zone, the digest and the account as statements, not as buttons', async () => {
    await draw('light');

    // Three rows, three destinations that are not built. The chevron follows the
    // destination, so none of the three is a button and none of them carries a
    // mark promising one. They become buttons on the day their surfaces land.
    const names = screen
      .getAllByRole('button')
      .map((control) => String(control.props['accessibilityLabel'] ?? ''));

    expect(names.some((name) => name.startsWith('Zone '))).toBe(false);
    expect(names.some((name) => name.startsWith(ACCOUNT))).toBe(false);
    expect(names.some((name) => name.includes('message a day'))).toBe(false);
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

describe.each(SCHEMES)('the way out, in %s', (scheme) => {
  it('is the quiet control and not another row', async () => {
    await draw(scheme);

    // Full width, centred and underlined is what tells the way out apart from a
    // row at a glance. A session-ending action behind the same shape a gardener
    // has been tapping to change their units is a trap.
    expect(styleOf(screen.getByText(SIGN_OUT))).toMatchObject({
      color: color('action.quietLabel', scheme),
      fontSize: tokens.type.scale.bodyLarge.size,
      textDecorationLine: 'underline',
    });
    expect(styleOf(screen.getByRole('button', { name: SIGN_OUT }))).toMatchObject({
      alignSelf: 'stretch',
      minHeight: tokens.touch.min,
    });
  });

  it('stands below the account it acts on, held off the list above it', async () => {
    await draw(scheme);

    expect(
      styleOf(drawn(screen.getByRole('button', { name: SIGN_OUT }).parent, 'the way out')),
    ).toMatchObject({ paddingTop: tokens.space.md });
  });
});

describe('what the way out does', () => {
  it('ends the session', async () => {
    await draw('light');

    await userEvent.press(screen.getByRole('button', { name: SIGN_OUT }));

    expect(session.calls).toBe(1);
  });

  it('says what it is doing and shuts while it does it', async () => {
    // Two presses would start a second sign-out behind the first. The design
    // system draws no greyed state for a way out, so the label is the whole
    // state and the control is simply shut for as long as it runs.
    await draw('light');
    session.hold = true;

    await userEvent.press(screen.getByRole('button', { name: SIGN_OUT }));

    const running = screen.getByRole('button', { name: SIGNING_OUT });
    expect(running.props['accessibilityState']).toMatchObject({ disabled: true });

    await userEvent.press(running);
    expect(session.calls).toBe(1);

    session.release?.();
  });

  it('says out loud what went wrong, rather than leaving the gardener signed in in silence', async () => {
    await draw('light');
    session.outcome = { kind: 'failed', message: WENT_WRONG };

    await userEvent.press(screen.getByRole('button', { name: SIGN_OUT }));

    expect(styleOf(screen.getByText(WENT_WRONG))).toMatchObject({
      color: color('status.late.ink', 'light'),
    });
  });
});
