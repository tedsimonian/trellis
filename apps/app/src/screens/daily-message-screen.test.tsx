import { cleanup, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FAILED_HEADING, TRY_AGAIN } from '../day/copy';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, styleOf } from '../ui/drawn.test-helper';
import {
  CLOSE_AND_KEEP_THE_HOUR,
  FROST_WARNINGS_ONLY,
  HOW_I_REACH_YOU,
  HOW_OFTEN_SHOULD_I_WRITE,
  NOTHING_I_WRITE_REACHES_YOU,
  NOTIFICATIONS_ARE_OFF_FOR_TRELLIS,
  OPEN_YOUR_PHONE_SETTINGS,
  THE_MESSAGE_THAT_ARRIVES,
  WHEN_IT_ARRIVES,
  couldNotSaveSentence,
  frostPromise,
  hourBoundLine,
  hourLabel,
  messagesPerDayLine,
} from '../you/copy';
import { ACCOUNT_DEFAULT_REACH, CHOOSABLE_HOURS, MESSAGES_PER_DAY, type Reach } from '../you/reach';
import { useReach } from '../you/use-reach';
import { DailyMessageScreen } from './daily-message-screen';

/**
 * The screen behind the daily-message row, held to `screens-daily-message.html`.
 *
 * It is drawn over the real store rather than over a stub handle, because the
 * two things the card asks hardest for are about what is stored: an answer is
 * marked only once the account holds it, and both answers live on the account
 * rather than on the device. So the account is an object in this file, the
 * screen presses real controls against the real `useReach`, and a remount is
 * what proves the answer survived.
 *
 * The words are read off the rendered tree rather than off a snapshot, for the
 * reason the whole rebuild happened: the screen this replaced passed its own
 * tests while drawing a screen the design system had already refused.
 */

/** The palette every case is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone says about letting messages through, swapped per test. */
const platform = vi.hoisted<{ permission: 'granted' | 'denied' }>(() => ({
  permission: 'granted',
}));

/** What the account holds, and every call made against it. */
const account = vi.hoisted<{ held: Reach; refuses: boolean; writes: Reach[] }>(() => ({
  held: { enabled: true, hourLocal: 7 },
  refuses: false,
  writes: [],
}));

/** Where the way out of the refused state went. */
const settings = vi.hoisted(() => ({ opened: 0 }));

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

/**
 * The notification permission, fixed rather than read.
 *
 * The real hook is `expo-notifications`, which this runner cannot load at all,
 * and an `AppState` subscription. `notify/permission-watch.test.ts` holds the
 * rule; this file is about what the screen draws from the answer.
 */
vi.mock('../notify/use-permission', () => ({
  useNotificationPermission: () => platform.permission,
  refreshNotificationPermission: () => undefined,
}));

/** The phone's own settings, which a test runner has none of. */
vi.mock('../notify/settings-link', () => ({
  openNotificationSettings: () => {
    settings.opened += 1;
    return Promise.resolve();
  },
}));

/** The account, in memory, so a press can be read back and a remount can find it. */
vi.mock('../you/reach-account', () => ({
  readReach: () => Promise.resolve(account.held),
  writeReach: (reach: Reach) => {
    if (account.refuses) return Promise.reject(new Error('the account would not take it'));
    account.writes.push(reach);
    account.held = reach;
    return Promise.resolve();
  },
}));

/** Both palettes, because a colour is the half the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What a screen reader is told in place of the way back. */
const BACK = 'Back';

/**
 * The screen over the real store, which is how the app itself draws it.
 *
 * Nothing is drawn until the account has answered, which is not a convenience:
 * the row that opens this screen is itself held back until then, so on a phone
 * the screen can only ever mount with the gardener's own answer already in hand.
 * That matters to the list of hours, which takes the hour that stands once, when
 * the sheet holding it is opened. See `reachRows` in `you-screen.tsx`.
 */
function Screen(): React.JSX.Element | null {
  const reach = useReach();
  if (!reach.ready) return null;
  return <DailyMessageScreen onBack={() => undefined} reach={reach} />;
}

/**
 * Closes the app and opens it again on the same screen.
 *
 * The whole tree goes, so nothing of the old store survives into the new one and
 * what the screen draws afterwards can only have come from the account.
 */
async function restart(): Promise<void> {
  await cleanup();
  await draw();
}

/**
 * Draws the screen and waits for the account to have answered.
 *
 * @param scheme - The palette to draw it in.
 */
async function draw(scheme: ColorScheme = 'light'): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <Screen />
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByText(HOW_OFTEN_SHOULD_I_WRITE)).toBeTruthy();
  });
}

/** The answer that switches the daily message on, in the words both surfaces use. */
const ONE_A_DAY = messagesPerDayLine(MESSAGES_PER_DAY);

/**
 * Three hours off the list the sweep sends against, rather than written down.
 *
 * Each case names the hour it puts the account on, so what a row states and what
 * the sheet marks are both read against an hour this file chose rather than one
 * a default happened to hold.
 */
const FIRST_HOUR = CHOOSABLE_HOURS[0] ?? 0;
const SECOND_HOUR = CHOOSABLE_HOURS[1] ?? 0;
const LAST_HOUR = CHOOSABLE_HOURS.at(-1) ?? 0;

/**
 * What a screen reader hears in place of the row that states the hour.
 *
 * `PickRow` reads its name and its caption out as one phrase, so that row and
 * the row for the same hour inside the sheet it opens carry two different
 * names. That is what lets each case below say which of the two it means, while
 * the sheet is up and both are in the tree.
 *
 * @param hour - The hour the row states.
 * @returns The row's own name.
 */
function hourRow(hour: number): string {
  return `${hourLabel(hour)}, ${WHEN_IT_ARRIVES}`;
}

/**
 * Opens the list of hours from the row that states the standing one.
 *
 * @param standing - The hour on the account, which is what the row states.
 */
async function openTheHours(standing: number): Promise<void> {
  await userEvent.press(screen.getByRole('button', { name: hourRow(standing) }));
}

/**
 * How many surfaces ask when the message arrives while the sheet is up: the row
 * at rest, and the sheet answering it.
 */
const THE_ROW_AND_THE_SHEET = 2;

beforeEach(() => {
  account.held = ACCOUNT_DEFAULT_REACH;
  account.refuses = false;
  account.writes = [];
  settings.opened = 0;
  platform.permission = 'granted';
});

describe.each(SCHEMES)('the shape the card draws, in %s', (scheme) => {
  it('carries the way back and nothing else in the bar', async () => {
    await draw(scheme);

    // "The app bar carries the back control and nothing else... the question is
    // the heading, and a title above it would say the same thing at a smaller
    // size." The row's own group heading was the title until 2026-08-18.
    expect(screen.getByLabelText(BACK)).toBeTruthy();
    expect(screen.queryByText(HOW_I_REACH_YOU)).toBeNull();
  });

  it('asks the question at the step the system gives the one thing being asked', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(HOW_OFTEN_SHOULD_I_WRITE))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.actionTitle.size,
      fontWeight: tokens.type.scale.actionTitle.weight,
    });
    // The action moment is the text family, never the serif that narrates.
    expect(styleOf(screen.getByText(HOW_OFTEN_SHOULD_I_WRITE))['fontFamily']).not.toBe(
      DISPLAY_FONT_FAMILY,
    );
  });

  it('scopes the question and promises the frost warning under the answers', async () => {
    await draw(scheme);

    expect(screen.getByText(THE_MESSAGE_THAT_ARRIVES)).toBeTruthy();
    const promise = screen.getByText(frostPromise(true));
    // `text.secondary` and never `text.muted`: a 15dp sentence is body, and the
    // card measures the quiet ink under body's own sunlight floor.
    expect(styleOf(promise)).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
  });
});

describe('the hour, which is one row and a list behind it', () => {
  it('states the hour that stands, and draws no list until it is asked for', async () => {
    account.held = { enabled: true, hourLocal: FIRST_HOUR };
    await draw();

    // The captain's playtest of 3 September 2026: fourteen rows under the two
    // answers made the list the tallest thing on a screen whose question is
    // asked above it, so the screen states the hour and holds the rest back.
    expect(screen.getByRole('button', { name: hourRow(FIRST_HOUR) })).toBeTruthy();
    expect(screen.queryByRole('button', { name: hourLabel(SECOND_HOUR) })).toBeNull();
    expect(screen.queryByText(hourBoundLine(CHOOSABLE_HOURS))).toBeNull();
  });

  it('draws each hour as a row rather than as a control of its own', async () => {
    await draw();
    await openTheHours(FIRST_HOUR);

    // The card refuses the other reading by name: fourteen 56dp boxes each
    // carrying a 2dp boundary "reads as fourteen decisions rather than as one
    // list". A row carries a hairline between it and the row above and nothing
    // around it, which the two answers behind the sheet do carry.
    const row = screen.getByRole('button', { name: hourLabel(FIRST_HOUR) });
    const answer = screen.getByRole('button', { name: FROST_WARNINGS_ONLY });

    expect(styleOf(row)['borderWidth']).toBeUndefined();
    expect(styleOf(answer)['borderWidth']).toBe(tokens.border.meaningful);
    expect(styleOf(row)['minHeight']).toBe(tokens.touch.control);
  });

  it('asks the question again over the list, and says where the list stops', async () => {
    await draw();
    await openTheHours(FIRST_HOUR);

    // The row asks it at rest and the sheet asks it while it is being answered,
    // and the bound is said rather than hidden, so a list that stops at 20:00
    // does not read as one that failed to load the rest.
    expect(screen.getAllByText(WHEN_IT_ARRIVES)).toHaveLength(THE_ROW_AND_THE_SHEET);
    expect(screen.getByText(hourBoundLine(CHOOSABLE_HOURS))).toBeTruthy();
  });

  it('offers every hour from the last one, which is where the list opens', async () => {
    // "A gardener who set 18:00 arrives at a screen whose answer is off the
    // bottom and reads the list as having no answer at all." Where the list is
    // scrolled to is a position no test here can read, so what is held instead
    // is the half that can be: an hour late in the day is offered its own row
    // and every earlier one beside it, rather than standing alone.
    account.held = { enabled: true, hourLocal: LAST_HOUR };
    await draw();
    await openTheHours(LAST_HOUR);

    for (const hour of CHOOSABLE_HOURS) {
      expect(screen.getByRole('button', { name: hourLabel(hour) })).toBeTruthy();
    }
  });

  it('marks the hour that stands with a fill and a tick, and announces it', async () => {
    account.held = { enabled: true, hourLocal: FIRST_HOUR };
    await draw();
    await openTheHours(FIRST_HOUR);

    const standing = screen.getByRole('button', { name: hourLabel(FIRST_HOUR) });
    const other = screen.getByRole('button', { name: hourLabel(SECOND_HOUR) });

    expect(styleOf(standing)['backgroundColor']).toBe(color('bg.sunken', 'light'));
    expect(styleOf(other)['backgroundColor']).toBeUndefined();
    // Announced as well as drawn, which the card asks for by name.
    expect(standing.props['accessibilityState']).toMatchObject({ selected: true });
    expect(other.props['accessibilityState']).toMatchObject({ selected: false });
  });

  it('goes away by its scrim, which is named by what pressing it does', async () => {
    await draw();
    await openTheHours(FIRST_HOUR);

    await userEvent.press(screen.getByRole('button', { name: CLOSE_AND_KEEP_THE_HOUR }));

    // No sheet in this product carries a close control, so the scrim's own name
    // is the whole of what a gardener who cannot see the sheet edge is told,
    // and leaving by it settles nothing.
    expect(screen.queryByRole('button', { name: hourLabel(SECOND_HOUR) })).toBeNull();
    expect(account.writes).toHaveLength(0);
  });

  it('offers no hour at all with the daily message off', async () => {
    account.held = { enabled: false, hourLocal: FIRST_HOUR };
    await draw();

    // The hour is a detail of one of the two answers rather than a second
    // question, so with that answer gone there is nothing to ask.
    expect(screen.queryByText(WHEN_IT_ARRIVES)).toBeNull();
    expect(screen.queryByRole('button', { name: hourRow(FIRST_HOUR) })).toBeNull();
  });
});

describe('what a press does, which is the whole act', () => {
  it('announces which of the two answers stands', async () => {
    await draw();

    expect(
      screen.getByRole('button', { name: ONE_A_DAY }).props['accessibilityState'],
    ).toMatchObject({ selected: true });
    expect(
      screen.getByRole('button', { name: FROST_WARNINGS_ONLY }).props['accessibilityState'],
    ).toMatchObject({ selected: false });
  });

  it('switches the message off on the account, and it survives a restart', async () => {
    await draw();

    await userEvent.press(screen.getByRole('button', { name: FROST_WARNINGS_ONLY }));
    await waitFor(() => {
      expect(account.writes).toHaveLength(1);
    });

    // On the account and never on the device: the server is what sends, so a
    // preference the phone kept to itself would turn nothing off.
    expect(account.writes.at(0)).toStrictEqual({ enabled: false, hourLocal: 7 });
    await restart();
    expect(
      screen.getByRole('button', { name: FROST_WARNINGS_ONLY }).props['accessibilityState'],
    ).toMatchObject({ selected: true });
  });

  it('moves the hour on the account, and that survives a restart too', async () => {
    await draw();
    await openTheHours(FIRST_HOUR);

    await userEvent.press(screen.getByRole('button', { name: hourLabel(SECOND_HOUR) }));
    await waitFor(() => {
      expect(account.writes).toHaveLength(1);
    });

    expect(account.writes.at(0)).toStrictEqual({ enabled: true, hourLocal: SECOND_HOUR });
    // One press is the whole act: the sheet is spent by it, and the row behind
    // it states the answer, which is the receipt the card asks for.
    expect(screen.queryByRole('button', { name: CLOSE_AND_KEEP_THE_HOUR })).toBeNull();
    await restart();
    expect(screen.getByRole('button', { name: hourRow(SECOND_HOUR) })).toBeTruthy();
  });
});

describe('when it cannot be saved', () => {
  it('says so above the answers, names what is still stored, and offers no control', async () => {
    account.refuses = true;
    await draw();

    await userEvent.press(screen.getByRole('button', { name: FROST_WARNINGS_ONLY }));

    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });
    expect(screen.getByText(couldNotSaveSentence(ACCOUNT_DEFAULT_REACH))).toBeTruthy();
    // "The answers are the retry it offers, so a Try again button under the card
    // would be a second control for the same act."
    expect(screen.queryByText(TRY_AGAIN)).toBeNull();
  });

  it('leaves the mark where the account still has it', async () => {
    account.refuses = true;
    await draw();

    await userEvent.press(screen.getByRole('button', { name: FROST_WARNINGS_ONLY }));
    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });

    // "A press that failed leaves the mark where it was, because moving it and
    // then moving it back would tell the gardener the change happened."
    expect(
      screen.getByRole('button', { name: ONE_A_DAY }).props['accessibilityState'],
    ).toMatchObject({ selected: true });
  });

  it('lets the answers be the retry, and clears the message when one lands', async () => {
    account.refuses = true;
    await draw();
    await userEvent.press(screen.getByRole('button', { name: FROST_WARNINGS_ONLY }));
    await waitFor(() => {
      expect(screen.getByText(FAILED_HEADING)).toBeTruthy();
    });

    account.refuses = false;
    await userEvent.press(screen.getByRole('button', { name: FROST_WARNINGS_ONLY }));

    await waitFor(() => {
      expect(screen.queryByText(FAILED_HEADING)).toBeNull();
    });
    expect(account.held).toStrictEqual({ enabled: false, hourLocal: 7 });
  });
});

describe('when the phone will let nothing through', () => {
  it('says it plainly and offers the one way out', async () => {
    platform.permission = 'denied';
    await draw();

    expect(screen.getByText(NOTIFICATIONS_ARE_OFF_FOR_TRELLIS)).toBeTruthy();
    expect(screen.getByText(NOTHING_I_WRITE_REACHES_YOU)).toBeTruthy();
    expect(screen.getByRole('button', { name: OPEN_YOUR_PHONE_SETTINGS })).toBeTruthy();
  });

  it('is not drawn as a failure, because a refusal is an answer', async () => {
    platform.permission = 'denied';
    await draw('light');

    // No status hue and no ruled edge: the plain raised card the surfaces card
    // publishes. The ruled late card is what a save that did not happen draws,
    // and the two must not be the same picture.
    const card = drawn(screen.getByText(NOTIFICATIONS_ARE_OFF_FOR_TRELLIS).parent, 'refused card');
    expect(styleOf(card)).toMatchObject({
      backgroundColor: color('bg.raised', 'light'),
      borderColor: color('border.hairline', 'light'),
      borderWidth: tokens.border.hairline,
    });
    expect(styleOf(card)['borderLeftWidth']).toBeUndefined();
    expect(screen.queryByText(FAILED_HEADING)).toBeNull();
  });

  it('puts the condition in front of the promise rather than withdrawing it', async () => {
    platform.permission = 'denied';
    await draw();

    expect(screen.getByText(frostPromise(false))).toBeTruthy();
    expect(screen.queryByText(frostPromise(true))).toBeNull();
  });

  it('leaves everything under it pressing and storing', async () => {
    platform.permission = 'denied';
    await draw();

    // "Both answers and all fourteen hours still press and still store... an
    // hour chosen here is the hour the message arrives at on the day
    // notifications come back on."
    await openTheHours(FIRST_HOUR);
    await userEvent.press(screen.getByRole('button', { name: hourLabel(SECOND_HOUR) }));

    await waitFor(() => {
      expect(account.writes.at(0)).toStrictEqual({ enabled: true, hourLocal: SECOND_HOUR });
    });
  });

  it('goes to the phone’s own settings, which is the only way back', async () => {
    platform.permission = 'denied';
    await draw();

    await userEvent.press(screen.getByRole('button', { name: OPEN_YOUR_PHONE_SETTINGS }));

    expect(settings.opened).toBe(1);
  });

  it('says nothing at all once the phone lets messages through', async () => {
    await draw();

    expect(screen.queryByText(NOTIFICATIONS_ARE_OFF_FOR_TRELLIS)).toBeNull();
    expect(screen.queryByText(OPEN_YOUR_PHONE_SETTINGS)).toBeNull();
  });
});
