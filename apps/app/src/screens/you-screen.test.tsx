import type { Session } from '@supabase/supabase-js';
import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { TemperatureUnit, UnitSystem, WeeklyTimeBudget } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING } from '../day/copy';
import { loadSeason } from '../day/season';
import { NOTICES_TITLE } from '../notices/copy';
import { TIME_BUDGET_ANSWER } from '../onboarding/copy';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { SeededSeasonProvider } from '../use-season.test-helper';
import { styleOf } from '../ui/drawn.test-helper';
import type { UnitPreferencesHandle } from '../use-unit-preferences';
import {
  ACCOUNT,
  BRIGHT_LIGHT,
  BRIGHT_LIGHT_ANSWER,
  HOW_I_REACH_YOU,
  HOW_I_SHOW_IT,
  HOW_MANY_JOBS_A_WEEK,
  NOTIFICATIONS_ARE_OFF,
  MEASUREMENTS,
  SEE_THE_GARDEN,
  SIGN_OUT,
  TEMPERATURE,
  THEME,
  TURN_THEM_ON_IN_YOUR_PHONE_SETTINGS,
  YOUR_ACCOUNT,
  YOUR_GARDEN,
  YOU_TITLE,
  couldNotSaveUnitsSentence,
  digestCaption,
  digestLine,
} from '../you/copy';
import { cityOf } from '../you/city';
import { ACCOUNT_DEFAULT_REACH, type Reach } from '../you/reach';
import { ACCOUNT_DEFAULT_TIME_BUDGET } from '../you/time-budget';
import type { ReachHandle } from '../you/use-reach';
import type { TimeBudgetHandle } from '../you/use-time-budget';
import { YouScreen } from './you-screen';

/**
 * The You tab, held to `component-surfaces.html` and to the prototype that draws
 * from it.
 *
 * The screen was a centred block of three rows and a button until this file
 * existed. What it is now is a scrolling list under an app bar, in the four
 * labelled groups the card draws, and what this file watches is that the
 * settings rows still do exactly what they did.
 *
 * **The four groups are sorted by what an answer changes**, which is the rule
 * `component-surfaces.html` states and the third group was renamed for on
 * 22 August 2026. What this file holds is the consequence a rename cannot be
 * proved by on its own: the notices are not on this list at all, because a
 * licence document answers nothing and so has no group.
 *
 * **The way out is not on this screen and this file proves that too.**
 * `component-sign-out.html` moved it onto the Account screen the account row
 * opens, so the last row of the third group is a way through rather than a
 * statement, and there is no control at the foot of the list.
 * `account-screen.test.tsx` is where the control itself is held to the card.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone says about letting messages through, swapped per test. */
const platform = vi.hoisted<{ permission: 'granted' | 'denied' }>(() => ({
  permission: 'granted',
}));

/**
 * The notification permission, fixed rather than read.
 *
 * The real hook is a platform call and an `AppState` subscription, and both are
 * proved in `notify/permission-watch.test.ts`. Replacing it is what lets this
 * file draw the daily-message row in each of its three states.
 */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => platform.permission,
  refreshNotificationPermission: () => undefined,
}));

/** What the two palette rows were told to become, so a press can be read back. */
const chosen = vi.hoisted<{ theme: string | null; brightLight: string | null }>(() => ({
  theme: null,
  brightLight: null,
}));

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
    brightLight: 'switches_to_light',
    scheme: palette.scheme,
    ready: true,
    setChoice: (value: string) => {
      chosen.theme = value;
    },
    setBrightLight: (value: string) => {
      chosen.brightLight = value;
    },
  }),
}));

/** Both palettes, because a colour is the half of this the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/**
 * What the account says about being reached, already read.
 *
 * A plain object rather than the real store, because the store is a Supabase
 * read and a Supabase write and neither is what this file is about. What it does
 * carry is `ready`, which is the one thing the screen changes shape on.
 *
 * @param reach - The stored answer.
 * @param ready - Whether the account has answered yet.
 * @returns The handle.
 */
function reachHandle(reach: Reach = ACCOUNT_DEFAULT_REACH, ready = true): ReachHandle {
  return {
    reach,
    ready,
    saveFailed: false,
    setEnabled: () => undefined,
    setHour: () => undefined,
  };
}

/**
 * What the account says the gardener's week holds, already read.
 *
 * A plain object for the reason `reachHandle` is one, and carrying `ready` for
 * the same reason: it is what the third row of the first group waits on.
 *
 * @param budget - The stored band.
 * @param ready - Whether the account has answered yet.
 * @returns The handle.
 */
function timeBudgetHandle(
  budget: WeeklyTimeBudget = ACCOUNT_DEFAULT_TIME_BUDGET,
  ready = true,
): TimeBudgetHandle {
  return { budget, ready, saveFailed: false, setBudget: () => undefined };
}

/** The address the account row states. */
const ADDRESS = 'gardener@trellis.invalid';

/**
 * The city the first garden row leads with.
 *
 * Read off the season rather than typed, because it is the seeded garden's own
 * place and this file is not the place to restate it.
 */
const CITY = cityOf(loadSeason(), null).location.label;

/** A signed-in session, narrowed to the one field this screen reads. */
const SESSION = {
  user: { email: ADDRESS, app_metadata: { provider: 'google' } },
} as unknown as Session;

/**
 * The two unit settings, with their setters recorded.
 *
 * @param length - The length system the rows open on.
 * @param temperature - The temperature scale they open on.
 * @param saveFailed - Whether the last change did not reach the account.
 * @returns The handle, and what each setter was last given.
 */
function unitsHandle(
  length: UnitSystem = 'metric',
  temperature: TemperatureUnit = 'celsius',
  saveFailed = false,
): { handle: UnitPreferencesHandle; set: { length: string | null; temperature: string | null } } {
  const set: { length: string | null; temperature: string | null } = {
    length: null,
    temperature: null,
  };
  return {
    handle: {
      preferences: { length, temperature },
      ready: true,
      saveFailed,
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
 * @param leads - Where each of the five rows that lead somewhere goes.
 * @param reach - What the account says about being reached.
 * @param notifications - What the phone says about letting messages through.
 * @param timeBudget - What the account says the gardener's week holds.
 */
async function draw(
  scheme: ColorScheme,
  units: UnitPreferencesHandle = unitsHandle().handle,
  leads: {
    readonly place?: () => void;
    readonly garden?: () => void;
    readonly account?: () => void;
    readonly message?: () => void;
    readonly time?: () => void;
  } = {},
  reach: ReachHandle = reachHandle(),
  notifications: 'granted' | 'denied' = 'granted',
  timeBudget: TimeBudgetHandle = timeBudgetHandle(),
): Promise<void> {
  palette.scheme = scheme;
  chosen.theme = null;
  chosen.brightLight = null;
  platform.permission = notifications;
  await render(
    <ThemeProvider>
      <SeededSeasonProvider>
        <YouScreen
          city={cityOf(loadSeason(), null)}
          onOpenAccount={leads.account ?? (() => undefined)}
          onOpenGarden={leads.garden ?? (() => undefined)}
          onOpenMessage={leads.message ?? (() => undefined)}
          onOpenPlace={leads.place ?? (() => undefined)}
          onOpenTime={leads.time ?? (() => undefined)}
          reach={reach}
          session={SESSION}
          timeBudget={timeBudget}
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

  it('draws the four groups the design system labels, and no fifth', async () => {
    await draw(scheme);

    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(HOW_I_REACH_YOU)).toBeTruthy();
    expect(screen.getByText(HOW_I_SHOW_IT)).toBeTruthy();
    expect(screen.getByText(YOUR_ACCOUNT)).toBeTruthy();
    expect(screen.getByText(ACCOUNT)).toBeTruthy();
  });

  it('leads the first garden row with the city, and puts the zone under it', async () => {
    await draw(scheme);

    // The row led with the zone until 24 August 2026, which is something the
    // product worked out rather than something the gardener said, and it is why
    // somebody who has moved could not find where to say so. The city is the
    // answer they gave; the zone is what follows from it.
    expect(screen.getByText(CITY)).toBeTruthy();
    expect(screen.getByText(/^Zone /u)).toBeTruthy();
    expect(screen.getByRole('button', { name: new RegExp(`^${CITY}, Zone `, 'u') })).toBeTruthy();
  });

  it('keeps the notices off the list, because a licence document answers nothing', async () => {
    await draw(scheme);

    // They were a row under a group called "The app" until 22 August 2026, and
    // that group is what the four-group rule replaced: there is no question you
    // can ask of a document that puts it in one of these four. It reads on the
    // Account screen instead, under the build it is a property of, which
    // `account-screen.test.tsx` holds.
    expect(screen.queryByText(NOTICES_TITLE)).toBeNull();
  });

  it('states what the account says about being reached, rather than a written-down hour', async () => {
    await draw(scheme);

    expect(screen.getByText(digestLine(ACCOUNT_DEFAULT_REACH, true))).toBeTruthy();
    expect(screen.getByText(digestCaption(ACCOUNT_DEFAULT_REACH, true))).toBeTruthy();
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

    await userEvent.press(screen.getByRole('button', { name: new RegExp(SEE_THE_GARDEN, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('opens the account from the row that names it', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { account: opened });

    await userEvent.press(screen.getByRole('button', { name: new RegExp(ADDRESS, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('opens the city from the row that names it', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { place: opened });

    await userEvent.press(screen.getByRole('button', { name: new RegExp(`^${CITY}`, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('opens the weekly time budget from the row that states it', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { time: opened });

    await userEvent.press(
      screen.getByRole('button', { name: new RegExp(HOW_MANY_JOBS_A_WEEK, 'u') }),
    );

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('opens the daily message from the row that states it', async () => {
    const opened = vi.fn();
    await draw('light', unitsHandle().handle, { message: opened });

    await userEvent.press(screen.getByRole('button', { name: /message a day/u }));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('leads with what the phone will do where it will do nothing', async () => {
    await draw('light', unitsHandle().handle, {}, reachHandle(), 'denied');

    // `screens-daily-message.html` draws a third row state, and the chevron
    // stays on it, "because the screen behind it is where the way through is".
    expect(screen.getByText(NOTIFICATIONS_ARE_OFF)).toBeTruthy();
    expect(screen.getByText(TURN_THEM_ON_IN_YOUR_PHONE_SETTINGS)).toBeTruthy();
    expect(screen.queryByText(digestLine(ACCOUNT_DEFAULT_REACH, true))).toBeNull();
    expect(
      screen.getByRole('button', { name: new RegExp(NOTIFICATIONS_ARE_OFF, 'u') }),
    ).toBeTruthy();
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

describe('the four settings rows, which must do exactly what they did before', () => {
  it('states each answer in words rather than carrying a switch', async () => {
    await draw('light', unitsHandle('imperial', 'fahrenheit').handle);

    expect(screen.getByRole('button', { name: `${THEME}, System` })).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: `${BRIGHT_LIGHT}, ${BRIGHT_LIGHT_ANSWER.switches_to_light}`,
      }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: `${MEASUREMENTS}, Imperial` })).toBeTruthy();
    expect(screen.getByRole('button', { name: `${TEMPERATURE}, Fahrenheit` })).toBeTruthy();
  });

  it('moves the theme on to the next value', async () => {
    await draw('light');

    await userEvent.press(screen.getByRole('button', { name: `${THEME}, System` }));

    expect(chosen.theme).toBe('light');
  });

  it('moves the bright-light rule on to the other answer, and never the theme', async () => {
    // `foundations-dark-theme.html` draws the row in both of its answers and
    // says one press moves it between them, "which is the whole choice". It is
    // its own setting: a gardener refusing to be overruled has not changed the
    // palette they asked for.
    await draw('light');

    await userEvent.press(
      screen.getByRole('button', {
        name: `${BRIGHT_LIGHT}, ${BRIGHT_LIGHT_ANSWER.switches_to_light}`,
      }),
    );

    expect(chosen.brightLight).toBe('keeps_your_theme');
    expect(chosen.theme).toBeNull();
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
    // else. The groups either side of it need no read and stay drawn.
    expect(screen.queryByText(HOW_I_SHOW_IT)).toBeNull();
    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(HOW_I_REACH_YOU)).toBeTruthy();
    expect(screen.getByText(YOUR_ACCOUNT)).toBeTruthy();
  });
});

describe('the weekly time budget, which is the one row of its group on the account', () => {
  it('states the band in the words setting up offered it in', async () => {
    await draw('light', unitsHandle().handle, {}, reachHandle(), 'granted', {
      ...timeBudgetHandle(),
      budget: 'thirty_minutes',
    });

    expect(screen.getByText(TIME_BUDGET_ANSWER.thirty_minutes)).toBeTruthy();
    expect(screen.getByText(HOW_MANY_JOBS_A_WEEK)).toBeTruthy();
  });

  it('joins the two rows above it rather than holding them back', async () => {
    await draw('light', unitsHandle().handle, {}, reachHandle(), 'granted', {
      ...timeBudgetHandle(),
      ready: false,
    });

    // The zone and the count of spaces come off a season already on the device
    // and are the only thing on this tab a gardener with no signal can be told,
    // so the heading stands over them while the account is still answering.
    // What the whole-or-nothing rule is about is a heading over nothing.
    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(SEE_THE_GARDEN)).toBeTruthy();
    expect(screen.queryByText(HOW_MANY_JOBS_A_WEEK)).toBeNull();
  });
});

describe('a unit change that did not reach the account', () => {
  it('says so over the two rows, in the words they still state', async () => {
    await draw('light', unitsHandle('metric', 'celsius', true).handle);

    expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    expect(
      screen.getByText(couldNotSaveUnitsSentence({ length: 'metric', temperature: 'celsius' })),
    ).toBeTruthy();
    // The rows have not moved, because nothing is marked until it is stored, and
    // they are the retry the card offers rather than a second control inside it.
    expect(screen.getByRole('button', { name: `${MEASUREMENTS}, Metric` })).toBeTruthy();
  });

  it('says nothing at all while every change is landing', async () => {
    await draw('light');

    expect(screen.queryByText(FAILED_HEADING)).toBeNull();
  });
});

describe.each(SCHEMES)('a group heading with nothing under it, in %s', (scheme) => {
  /**
   * Walkthrough 5's finding 11, in both palettes.
   *
   * "How I reach you" stood over an empty list for as long as the account read
   * had not answered, and on a build where that read never answers it stood
   * there for good. The product's own rule is four lines from where the row is
   * written, in `you/copy.ts`: "a row that simply goes empty reads as a screen
   * that failed to load".
   *
   * Both palettes, because the heading is drawn ink on a drawn ground and a gate
   * that only ever looked at one of them is half a gate. What changes here is
   * whether the words are on the screen at all, which is the same answer in
   * either, and that is the point: the fix must not be a colour.
   */
  it('states nothing about being reached until the account has answered', async () => {
    await draw(scheme, unitsHandle().handle, {}, reachHandle(ACCOUNT_DEFAULT_REACH, false));

    // The account default is what a fresh profile holds, not what this gardener
    // said, and a row drawn from it would tell somebody who had switched the
    // daily message off that it was still on for as long as the read took.
    expect(screen.queryByText(digestLine(ACCOUNT_DEFAULT_REACH, true))).toBeNull();
    // And the heading goes with the row. It stood over nothing until 2026-08-20,
    // which on a build whose read never lands is every frame rather than the
    // first: walkthrough 5's finding 11, against `you/copy.ts`'s own rule that
    // "a row that simply goes empty reads as a screen that failed to load".
    expect(screen.queryByText(HOW_I_REACH_YOU)).toBeNull();
    // The groups either side of it are known before any read and stay drawn, so
    // the screen is short of one group rather than blank.
    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(HOW_I_SHOW_IT)).toBeTruthy();
  });

  it('draws no empty heading when the read never answers at all', async () => {
    // A read that fails leaves `ready` false for good, because `use-reach.ts`
    // deliberately does not fall back to the account default. So the failed
    // state and the still-answering state are one state on this screen, and the
    // heading must be absent in it rather than merely late.
    await draw(
      scheme,
      { ...unitsHandle().handle, ready: false },
      {},
      reachHandle(ACCOUNT_DEFAULT_REACH, false),
    );

    expect(screen.queryByText(HOW_I_REACH_YOU)).toBeNull();
    expect(screen.queryByText(HOW_I_SHOW_IT)).toBeNull();
    expect(screen.getByText(YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(YOUR_ACCOUNT)).toBeTruthy();
  });
});
