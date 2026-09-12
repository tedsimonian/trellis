import type { Session } from '@supabase/supabase-js';
import { render, screen, userEvent, within } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { TemperatureUnit, TimeInvestment, UnitSystem } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING } from '../day/copy';
import { loadSeason } from '../day/season';
import { CITY } from '../garden/copy';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { SeededSeasonProvider } from '../use-season.test-helper';
import { styleOf } from '../ui/drawn.test-helper';
import { SHEET_SURFACE_ID } from '../ui/sheet';
import type { UnitPreferencesHandle } from '../use-unit-preferences';
import { cityOf } from '../you/city';
import {
  ACCOUNT,
  ALWAYS_ON,
  DAILY_MESSAGE,
  DELIVERY_TIME,
  DISPLAY,
  FROST_WARNINGS,
  GARDEN,
  MEASUREMENTS,
  NOTIFICATIONS,
  NOTIFICATIONS_NONE_DELIVERED,
  NOT_DELIVERED,
  NO_EMAIL,
  OFF,
  ON,
  PHONE_NOTIFICATIONS,
  SIGN_OUT,
  TEMPERATURE,
  THEME,
  TIME_INVESTMENT,
  WHEN_IT_ARRIVES,
  YOU_TITLE,
  couldNotSaveCity,
  couldNotSaveSentence,
  couldNotSaveTimeInvestment,
  couldNotSaveUnitsSentence,
  hourLabel,
  investmentPhrase,
} from '../you/copy';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, type Reach } from '../you/reach';
import { ACCOUNT_DEFAULT_TIME_INVESTMENT } from '../you/time-investment';
import type { ReachHandle } from '../you/use-reach';
import type { TimeInvestmentHandle } from '../you/use-time-investment';
import { YouScreen } from './you-screen';

/**
 * The You tab, held to what the captain asked of it on 5 September 2026.
 *
 * Three requirements, and this file is where two of them are proved. **Fewer
 * presses**: every case that changes something counts the presses it took, and
 * the answers that used to be a screen each are one press or two here. **Fewer
 * words**: a row is a name and its answer, so the cases read the rows by their
 * announced name rather than by a sentence under them, and there is nothing left
 * on this screen to read a helper line off.
 *
 * The third requirement is grouping, and that is what the group cases hold: four
 * one-word headings, each drawn whole or not at all.
 *
 * **One row opens a view all the same, and it is `Time investment`.** The
 * captain asked on 11 September 2026 for an amount, a unit and a period, and the
 * captain's own standing rule is that a setting carrying more than one control
 * is reached from this page rather than crammed into a row. So its case counts
 * the one press that opens the view, where the band it replaces took two to
 * answer, and what the view itself offers is `you/time-investment-view.test.ts`.
 *
 * **The rows that state an account answer are drawn over stub handles**, because
 * the stores are a Supabase read and a Supabase write and both are proved in
 * their own files. What this file is about is what the tab does with the answers
 * once it has them.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone says about letting messages through, swapped per test. */
const platform = vi.hoisted<{ permission: 'granted' | 'denied' }>(() => ({
  permission: 'granted',
}));

/** How many times the row that leads out to the phone's own list was followed. */
const phoneSettings = vi.hoisted<{ opened: number }>(() => ({ opened: 0 }));

/**
 * The notification permission, fixed rather than read.
 *
 * The real hook is a platform call and an `AppState` subscription, and both are
 * proved in `notify/permission-watch.test.ts`. Replacing it is what lets this
 * file draw the notification group in both of its shapes.
 */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => platform.permission,
  refreshNotificationPermission: () => undefined,
}));

/**
 * The way out to the phone's own notification list, counted rather than taken.
 *
 * It is an intent on a real handset, so nothing under this runner can follow it;
 * what the row promises is that pressing it asks the phone, which is what this
 * records.
 */
vi.mock('../notify/settings-link', () => ({
  openNotificationSettings: () => {
    phoneSettings.opened += 1;
    return Promise.resolve();
  },
}));

/** What the theme row was told to become, so a press can be read back. */
const chosen = vi.hoisted<{ theme: string | null }>(() => ({ theme: null }));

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
      chosen.theme = value;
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
 * carry is `ready`, which is the one thing the group changes shape on, and both
 * setters, which is how a press in place is read back.
 *
 * @param reach - The stored answer.
 * @param ready - Whether the account has answered yet.
 * @returns The handle, and what each setter was last given.
 */
function reachHandle(
  reach: Reach = ACCOUNT_DEFAULT_REACH,
  ready = true,
): { handle: ReachHandle; set: { enabled: boolean | null; hour: number | null } } {
  const set: { enabled: boolean | null; hour: number | null } = { enabled: null, hour: null };
  return {
    handle: {
      reach,
      ready,
      saveFailed: false,
      setEnabled: (value) => {
        set.enabled = value;
      },
      setHour: (value) => {
        set.hour = value;
      },
    },
    set,
  };
}

/**
 * What the account says the gardener's week holds, already read.
 *
 * A plain object for the reason `reachHandle` is one, and carrying `ready` for
 * the same reason: it is what the second row of the first group waits on.
 *
 * @param investment - The stored week.
 * @param ready - Whether the account has answered yet.
 * @returns The handle, and what the setter was last given.
 */
function timeInvestmentHandle(
  investment: TimeInvestment = ACCOUNT_DEFAULT_TIME_INVESTMENT,
  ready = true,
): { handle: TimeInvestmentHandle; set: { investment: TimeInvestment | null } } {
  const set: { investment: TimeInvestment | null } = { investment: null };
  return {
    handle: {
      investment,
      ready,
      saveFailed: false,
      setInvestment: (value) => {
        set.investment = value;
      },
    },
    set,
  };
}

/** The address the account row is named by. */
const ADDRESS = 'gardener@trellis.invalid';

/** Half an hour a week, which is the week the band `thirty_minutes` bought. */
const THIRTY_MINUTES_A_WEEK: TimeInvestment = { amount: 30, unit: 'minute', period: 'week' };

/** An hour a day, which is the captain's own example of a week no band names. */
const AN_HOUR_A_DAY: TimeInvestment = { amount: 1, unit: 'hour', period: 'day' };

/**
 * The city the first garden row states.
 *
 * Read off the season rather than typed, because it is the seeded garden's own
 * place and this file is not the place to restate it.
 */
const PLACE = cityOf(loadSeason(), null).location.label;

/** A signed-in session, narrowed to the one field this screen reads. */
const SESSION = {
  user: { email: ADDRESS, app_metadata: { provider: 'google' } },
} as unknown as Session;

/** The same session with no address on it, which is what the fallback is for. */
const NO_SESSION_ADDRESS = {
  user: { app_metadata: { provider: 'google' } },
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

/** Everything a case may say about the tab it is drawing. */
interface Drawing {
  /** The palette. */
  readonly scheme?: ColorScheme;
  /** The two unit settings. */
  readonly units?: UnitPreferencesHandle;
  /** What the account says about being reached. */
  readonly reach?: ReachHandle;
  /** What the account says the gardener's week holds. */
  readonly time?: TimeInvestmentHandle;
  /** What the phone says about letting messages through. */
  readonly notifications?: 'granted' | 'denied';
  /** Whether the device refused the last change of city. */
  readonly citySaveFailed?: boolean;
  /** Where the city row leads. */
  readonly onOpenCity?: () => void;
  /** Where the time investment row leads. */
  readonly onOpenTime?: () => void;
  /** Where the account row leads. */
  readonly onOpenAccount?: () => void;
  /** The signed-in session, whose address names the account row. */
  readonly session?: Session;
}

/**
 * What a case draws where it says nothing itself.
 *
 * One place rather than a fallback per prop, so what an unsaid field is worth is
 * read off this rather than off nine separate arms of the call below.
 *
 * A factory rather than a constant, because four of these are handles a case
 * reads a press back off: two cases sharing one object would share whatever the
 * first of them pressed.
 *
 * @returns Every field of `Drawing`, answered.
 */
function drawnByDefault(): Required<Drawing> {
  return {
    scheme: 'light',
    units: unitsHandle().handle,
    reach: reachHandle().handle,
    time: timeInvestmentHandle().handle,
    notifications: 'granted',
    citySaveFailed: false,
    onOpenCity: () => undefined,
    onOpenTime: () => undefined,
    onOpenAccount: () => undefined,
    session: SESSION,
  };
}

/**
 * Draws the tab.
 *
 * @param drawing - What this case is drawing, over the defaults.
 */
async function draw(drawing: Drawing = {}): Promise<void> {
  const drawn = { ...drawnByDefault(), ...drawing };
  palette.scheme = drawn.scheme;
  chosen.theme = null;
  phoneSettings.opened = 0;
  platform.permission = drawn.notifications;
  await render(
    <ThemeProvider>
      <SeededSeasonProvider>
        <YouScreen
          city={cityOf(loadSeason(), null)}
          citySaveFailed={drawn.citySaveFailed}
          onOpenAccount={drawn.onOpenAccount}
          onOpenCity={drawn.onOpenCity}
          onOpenTime={drawn.onOpenTime}
          reach={drawn.reach}
          session={drawn.session}
          time={drawn.time}
          units={drawn.units}
        />
      </SeededSeasonProvider>
    </ThemeProvider>,
  );
}

/**
 * A row, by the name and answer it announces.
 *
 * @param parts - The row's name, then whatever it states beside it.
 * @returns The row.
 */
function row(...parts: readonly string[]): ReturnType<typeof screen.getByRole> {
  return screen.getByRole('button', { name: parts.join(', ') });
}

/**
 * Whichever sheet a row opened, once it is up.
 *
 * Every claim about a list is made inside the sheet's own box, because a row of
 * the list and the row on the tab that opened it can carry the same words.
 *
 * @returns Queries scoped to the sheet.
 */
function sheet(): ReturnType<typeof within> {
  return within(screen.getByTestId(SHEET_SURFACE_ID));
}

describe.each(SCHEMES)('the shape of the tab, in %s', (scheme) => {
  it('carries the screen’s title in the app bar, set in the bundled serif', async () => {
    await draw({ scheme });

    expect(styleOf(screen.getByText(YOU_TITLE))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });

  it('sorts every row into one of four groups, each headed by one word', async () => {
    await draw({ scheme });

    expect(screen.getByText(GARDEN)).toBeTruthy();
    expect(screen.getByText(NOTIFICATIONS)).toBeTruthy();
    expect(screen.getByText(DISPLAY)).toBeTruthy();
    expect(screen.getByText(ACCOUNT)).toBeTruthy();
  });

  it('states each row as a name and its answer, and nothing under either', async () => {
    await draw({ scheme, time: timeInvestmentHandle(THIRTY_MINUTES_A_WEEK).handle });

    // The band was the row's own heading with an explanation under it until 6
    // September 2026, so the row a gardener scanned for the time they have was
    // headed `About 30 minutes a week`. The name is what stands on the left now,
    // and the answer is what stands with it: beside the name where it fits, and
    // under the name where it does not, which is the city row's own shape on
    // this same tab. `Time investment` is the second of those, and it is a
    // measurement rather than a taste, held by
    // `ui/every-settings-row-fits-one-line.test.ts`.
    expect(row(TIME_INVESTMENT, investmentPhrase(THIRTY_MINUTES_A_WEEK))).toBeTruthy();
    expect(row(CITY, PLACE)).toBeTruthy();
    expect(row(DAILY_MESSAGE, ON)).toBeTruthy();
  });

  it('names the account row by the address that is signed in', async () => {
    await draw({ scheme });

    // Every other product's account row does this, and it takes a word off the
    // tab: the heading over it already says `Account`, so a row called the same
    // thing said it twice and left the address to a sentence underneath.
    expect(row(ADDRESS)).toBeTruthy();
  });

  it('names the account row for itself where the session carries no address', async () => {
    await draw({ scheme, session: NO_SESSION_ADDRESS });

    // Unreachable through Google sign-in, which always returns one. The row is
    // named after the address, so what stands in for a missing one is a name
    // and never the caption the Account screen states in the same case: a row
    // that simply goes empty reads as a screen that failed to load.
    expect(row(NO_EMAIL)).toBeTruthy();
  });

  it('says nothing about the product’s own working', async () => {
    await draw({ scheme });

    // The city row carried the hardiness zone and the median last frost date
    // until 6 September 2026. Both are figures the product worked out rather
    // than answers the gardener gave, which is the captain's own reason for
    // demoting the zone on 24 August 2026.
    expect(screen.queryByText(/zone/iu)).toBeNull();
    expect(screen.queryByText(/last frost/iu)).toBeNull();
  });
});

describe('the city, which is one press rather than two', () => {
  it('opens the question itself rather than a screen that restates the row', async () => {
    const opened = vi.fn();
    await draw({ onOpenCity: opened });

    await userEvent.press(row(CITY, PLACE));

    // Two presses until 6 September 2026: one onto a screen that stated the
    // city, and one on the control there that opened the question.
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('states the city without a press at all', async () => {
    await draw();

    expect(screen.getByText(PLACE)).toBeTruthy();
  });
});

describe('the time investment, which opens a view of its own', () => {
  it('opens that view rather than the list of bands the row used to carry', async () => {
    const opened = vi.fn();
    await draw({ onOpenTime: opened, time: timeInvestmentHandle(AN_HOUR_A_DAY).handle });

    await userEvent.press(row(TIME_INVESTMENT, investmentPhrase(AN_HOUR_A_DAY)));

    // A sheet held the five bands until 11 September 2026, and a sheet is the
    // right shape for one question with a closed set of answers. This is three
    // controls, which is the case the captain's own rule reserves a view for.
    expect(opened).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
  });

  it('states a week no band could have named, without a press at all', async () => {
    await draw({ time: timeInvestmentHandle(AN_HOUR_A_DAY).handle });

    // The captain's own example of what the bands could not hold. The row is
    // what says the tab still reads without opening anything.
    expect(screen.getByText(investmentPhrase(AN_HOUR_A_DAY))).toBeTruthy();
  });

  it('joins the row above it rather than holding it back', async () => {
    await draw({ time: timeInvestmentHandle(ACCOUNT_DEFAULT_TIME_INVESTMENT, false).handle });

    // The city is on the device and the week is on the account, so holding the
    // heading until the network answered would leave the top of the tab empty
    // for as long as that took.
    expect(screen.getByText(GARDEN)).toBeTruthy();
    expect(row(CITY, PLACE)).toBeTruthy();
    expect(screen.queryByText(TIME_INVESTMENT)).toBeNull();
  });
});

describe('the daily message, which turns over on the row', () => {
  it('states which of the two answers stands', async () => {
    await draw({ reach: reachHandle({ enabled: false, hourLocal: 7 }).handle });

    expect(row(DAILY_MESSAGE, OFF)).toBeTruthy();
  });

  it('turns over on one press, with no screen and no sheet', async () => {
    const reach = reachHandle();
    await draw({ reach: reach.handle });

    await userEvent.press(row(DAILY_MESSAGE, ON));

    // Two presses until 6 September 2026, because the answers were on a screen
    // of their own that the row opened.
    expect(reach.set.enabled).toBe(false);
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
  });

  it('says what the press will do, for a screen reader', async () => {
    await draw();

    // A row with two answers carries no chevron, so nothing else on it says a
    // press reaches anything at all.
    expect(row(DAILY_MESSAGE, ON).props['accessibilityHint']).toBe(`Changes it to ${OFF}`);
  });
});

describe('the delivery hour, which is two presses rather than three', () => {
  it('states the hour the account holds', async () => {
    await draw({ reach: reachHandle({ enabled: true, hourLocal: 19 }).handle });

    expect(row(DELIVERY_TIME, hourLabel(19))).toBeTruthy();
  });

  it('opens the hours over the tab, and records the one that is pressed', async () => {
    const reach = reachHandle({ enabled: true, hourLocal: 7 });
    await draw({ reach: reach.handle });

    await userEvent.press(row(DELIVERY_TIME, hourLabel(7)));
    expect(sheet().getByText(WHEN_IT_ARRIVES)).toBeTruthy();

    const last = CHOOSABLE_HOURS.at(-1) ?? 7;
    await userEvent.press(sheet().getByRole('button', { name: hourLabel(last) }));

    expect(reach.set.hour).toBe(last);
    expect(screen.queryByTestId(SHEET_SURFACE_ID)).toBeNull();
  });

  it('is absent with frost warnings only, because there is no hour to state', async () => {
    await draw({ reach: reachHandle({ enabled: false, hourLocal: 7 }).handle });

    expect(screen.queryByText(DELIVERY_TIME)).toBeNull();
  });
});

describe('the promise the smaller answer rests on', () => {
  it('is a row of its own rather than a sentence under another one', async () => {
    await draw({ reach: reachHandle({ enabled: false, hourLocal: 7 }).handle });

    // `screens-daily-message.html` refuses a bare switch because it would state
    // one of the two answers and leave the gardener to work out the other. The
    // other is a row now, in two words.
    expect(screen.getByText(FROST_WARNINGS)).toBeTruthy();
    expect(screen.getByText(ALWAYS_ON)).toBeTruthy();
  });

  it('carries no handler, because there is nothing about it to change', async () => {
    await draw();

    // A row with nothing to change is a `View` rather than a `Pressable`, which
    // is `PickRow`'s own rule that a mark and a role are promises only a row
    // with somewhere to go may make.
    expect(screen.queryByRole('button', { name: `${FROST_WARNINGS}, ${ALWAYS_ON}` })).toBeNull();
  });
});

describe('a phone that will let nothing through', () => {
  it('opens the group on the way out to the phone’s own list', async () => {
    await draw({ notifications: 'denied' });

    await userEvent.press(row(PHONE_NOTIFICATIONS, OFF));

    expect(phoneSettings.opened).toBe(1);
  });

  it('keeps the gardener’s own stored answers, because they are still their answers', async () => {
    await draw({ notifications: 'denied' });

    expect(row(DAILY_MESSAGE, ON)).toBeTruthy();
    expect(row(DELIVERY_TIME, hourLabel(ACCOUNT_DEFAULT_REACH.hourLocal))).toBeTruthy();
  });

  it('says what a refusing phone costs, on the heading over every row it is true of', async () => {
    await draw({ notifications: 'denied' });

    // The rows under it are the gardener's own stored answers and are right to
    // stand, so `Daily message, on` over a delivery hour is a false statement
    // only while nothing says the phone will deliver neither. The heading is
    // where that is said, because it is true of the whole group at once and
    // because a row whose own press turns its answer over cannot carry a fact
    // the press could not change.
    expect(screen.getByText(NOTIFICATIONS_NONE_DELIVERED)).toBeTruthy();
    expect(screen.queryByText(NOTIFICATIONS)).toBeNull();
  });

  it('withdraws the frost promise rather than leaving it standing under that heading', async () => {
    await draw({ notifications: 'denied' });

    // The one message the product promises comes either way is the one whose
    // answer a refusing phone really does move, so the row states the promise
    // withdrawn instead of stating it.
    expect(screen.getByText(FROST_WARNINGS)).toBeTruthy();
    expect(screen.getByText(NOT_DELIVERED)).toBeTruthy();
    expect(screen.queryByText(ALWAYS_ON)).toBeNull();
  });

  it('leaves every stored answer where the account holds it, and leaves each press live', async () => {
    const reach = reachHandle();
    await draw({ notifications: 'denied', reach: reach.handle });

    // What shows the gardener's answers are kept is that they are still there
    // and still theirs to change, which is worth more than a sentence promising
    // it. The screen this replaced said it in a sentence and nothing anywhere
    // says that sentence now.
    await userEvent.press(row(DAILY_MESSAGE, ON));

    expect(reach.set.enabled).toBe(false);
  });

  it('states that consequence rather than offering a press that could not clear it', async () => {
    await draw({ notifications: 'denied' });

    // Nothing about it is the gardener's to change from this row: the phone is
    // what refuses, and `Phone notifications` above is the row that opens the
    // phone's own list. So it carries no handler and draws no mark, which is
    // `PickRow`'s own rule that a mark is a promise only a row with somewhere
    // to go may make.
    expect(
      screen.queryByRole('button', { name: `${FROST_WARNINGS}, ${NOT_DELIVERED}` }),
    ).toBeNull();
  });

  it('is absent where the phone is letting messages through', async () => {
    await draw({ notifications: 'granted' });

    expect(screen.queryByText(PHONE_NOTIFICATIONS)).toBeNull();
  });
});

describe('the three display rows, which must do exactly what they did before', () => {
  it('states each answer in words rather than carrying a switch', async () => {
    await draw({ units: unitsHandle('imperial', 'fahrenheit').handle });

    expect(row(THEME, 'System')).toBeTruthy();
    expect(row(MEASUREMENTS, 'Imperial')).toBeTruthy();
    expect(row(TEMPERATURE, 'Fahrenheit')).toBeTruthy();
  });

  it('moves the theme on to the next value', async () => {
    await draw();

    await userEvent.press(row(THEME, 'System'));

    expect(chosen.theme).toBe('light');
  });

  it('moves each unit setting on to the other one, and never the other setting', async () => {
    const units = unitsHandle('metric', 'celsius');
    await draw({ units: units.handle });

    await userEvent.press(row(MEASUREMENTS, 'Metric'));
    expect(units.set).toStrictEqual({ length: 'imperial', temperature: null });

    await userEvent.press(row(TEMPERATURE, 'Celsius'));
    expect(units.set).toStrictEqual({ length: 'imperial', temperature: 'fahrenheit' });
  });

  it('says what the next press will do, for a screen reader', async () => {
    await draw();

    expect(row(MEASUREMENTS, 'Metric').props['accessibilityHint']).toBe('Changes it to Imperial');
  });
});

describe('a group heading with nothing under it', () => {
  it('holds the display group back until both answers have been read', async () => {
    const units = unitsHandle();
    await draw({ units: { ...units.handle, ready: false } });

    // Whole or not at all: a row that arrived a moment after the ones beside it
    // would state a stored answer the gardener had already read as something
    // else. The groups either side of it need no read and stay drawn.
    expect(screen.queryByText(DISPLAY)).toBeNull();
    expect(screen.getByText(GARDEN)).toBeTruthy();
    expect(screen.getByText(NOTIFICATIONS)).toBeTruthy();
    expect(screen.getByText(ACCOUNT)).toBeTruthy();
  });

  it('states nothing about notifications until the account has answered', async () => {
    await draw({ reach: reachHandle(ACCOUNT_DEFAULT_REACH, false).handle });

    // The account default is what a fresh profile holds, not what this gardener
    // said, and a row drawn from it would tell somebody who had switched the
    // daily message off that it was still on for as long as the read took.
    expect(screen.queryByText(DAILY_MESSAGE)).toBeNull();
    expect(screen.queryByText(NOTIFICATIONS)).toBeNull();
    expect(screen.getByText(GARDEN)).toBeTruthy();
    expect(screen.getByText(DISPLAY)).toBeTruthy();
  });
});

describe('what leads somewhere, and what does not', () => {
  it('opens the account from the row that names it', async () => {
    const opened = vi.fn();
    await draw({ onOpenAccount: opened });

    await userEvent.press(row(ADDRESS));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('carries no way out of its own, because the account screen holds it', async () => {
    await draw();

    // The control stood at the foot of this list until 2026-08-12. It is one
    // press away now, behind the row that names the account, and a session
    // ending control in a list a gardener scrolls past on the way to the theme
    // is exactly what the card moved it off.
    expect(screen.queryByText(SIGN_OUT)).toBeNull();
  });
});

describe('a change the account or the device would not take', () => {
  it('says so above the group it is about, and never under it', async () => {
    await draw({ units: unitsHandle('metric', 'celsius', true).handle });

    expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    expect(
      screen.getByText(couldNotSaveUnitsSentence({ length: 'metric', temperature: 'celsius' })),
    ).toBeTruthy();
    // The rows have not moved, because they are the retry the card offers rather
    // than a second control inside it.
    expect(row(MEASUREMENTS, 'Metric')).toBeTruthy();
  });

  it('says it for the city, whose only refusal is device storage', async () => {
    await draw({ citySaveFailed: true });

    expect(screen.getByText(couldNotSaveCity(PLACE))).toBeTruthy();
  });

  it('says it for the time investment', async () => {
    const time = timeInvestmentHandle(AN_HOUR_A_DAY);
    await draw({ time: { ...time.handle, saveFailed: true } });

    // Said on the tab rather than on the view the answer was given on, because
    // every press on that view is itself the answer and the way back in its bar
    // is the whole way out: a gardener who has left is told over the row that
    // states what the account still holds.
    expect(screen.getByText(couldNotSaveTimeInvestment(AN_HOUR_A_DAY))).toBeTruthy();
  });

  it('says it for the daily message', async () => {
    const reach = reachHandle();
    await draw({ reach: { ...reach.handle, saveFailed: true } });

    expect(screen.getByText(couldNotSaveSentence(ACCOUNT_DEFAULT_REACH))).toBeTruthy();
  });

  it('says nothing at all while every change is landing', async () => {
    await draw();

    expect(screen.queryByText(FAILED_HEADING)).toBeNull();
  });
});
