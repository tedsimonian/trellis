import { act, render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WEATHER_DATA, WEATHER_SOURCE, WEATHER_SOURCE_TERMS } from '../attribution-copy';
import { NO_VERSION, VERSION, versionLine } from '../build-copy';
import type { BuildIdentity } from '../build-identity';
import { SIGN_OUT_NOT_ANSWERED, WRITE_TIMEOUT_MS, withinTheWaitBudget } from '../removal/budget';
import { DELETE_ACCOUNT_ROW } from '../removal/copy';
import { STILL_SIGNED_IN, type SignOutOutcome } from '../sign-out';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, styleOf, type Drawn } from '../ui/drawn.test-helper';
import { MESSAGE_SHELL_ID } from '../ui/message';
import {
  ACCOUNT_TITLE,
  APP,
  BACK_TO_YOU,
  COULD_NOT_SIGN_YOU_OUT,
  EMAIL,
  GOOGLE,
  NO_ADDRESS,
  SIGNED_IN_WITH,
  SIGNING_YOU_OUT,
  SIGN_OUT,
} from '../you/copy';
import { AccountScreen } from './account-screen';

/**
 * The Account screen, held to `component-sign-out.html`.
 *
 * That card is the whole of this screen: who is signed in, how, and the one
 * control that ends it. Three things about it are easy to lose and each of them
 * is a difference a reviewer holding the card would name, so each has a test:
 * the control is the outlined one and not the quiet one, the working state is
 * drawn rather than a grey, and the failure is a ruled card above the control
 * rather than a line under it.
 *
 * **What the screen states is a list of rows since 6 September 2026**, where it
 * was three stacked legend-figure-sentence blocks before that, so the cases that
 * read a type step read the row's own two steps: a name in `titleMedium` and its
 * answer in `bodyMedium`, which is what `PickRow` draws everywhere else in the
 * product. Nothing left the screen in that change, and the cases here are what
 * says so: every figure and the credit are still asserted, one row each.
 *
 * Both palettes, because the outline, the label and the late rule all swap ends
 * between them.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone reserves for its own navigation. */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/**
 * The phone's own insets, stated rather than measured, for the reason the
 * sign-in screen's own file gives: `vitest-native` replaces this module wholesale
 * and its hook answers from fixed state rather than from a provider.
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: (): EdgeInsets => NO_INSETS,
}));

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

/** The address the screen states. */
const ADDRESS = 'gardener@trellis.invalid';

/** The ordinal the screen no longer states, kept so a test can prove it does not. */
const A_VERSION_CODE = '19';

/** The commit it no longer states either, abbreviated the way the old line abbreviated it. */
const A_SHORT_COMMIT = '88f28ab';

/**
 * A build, as the phone would read one.
 *
 * Supplied rather than read, which is the whole point of the screen taking it as
 * a prop: every figure comes off `expo-application` and the Expo manifest on a
 * device, and a test that could only assert a constant would pass on a screen
 * that had stopped reading any of them.
 *
 * It carries the ordinal and the commit as well as the version, because what the
 * row draws is now a subset of what it is handed and only an identity holding
 * all three can prove the other two stayed off the screen.
 */
const A_BUILD: BuildIdentity = {
  version: '0.1.0',
  versionCode: A_VERSION_CODE,
  commit: `${A_SHORT_COMMIT}5ea39108ade978de2d0d1adeedf0ece76`,
};

/** A copy with no build behind it at all, which is what a browser draws. */
const NO_BUILD: BuildIdentity = { version: null, versionCode: null, commit: null };

/** A sign-out that never answers, for the tests that read the working drawing. */
function neverAnswers(): Promise<SignOutOutcome> {
  return new Promise<SignOutOutcome>(() => undefined);
}

/**
 * Draws the screen.
 *
 * @param scheme - The palette to draw it in.
 * @param onSignOut - What the control does.
 * @param email - The address signed in with, or null.
 * @param onBack - The way back to the You tab.
 * @param build - Which build is drawing it.
 * @param onDeleteAccount - Where the last row leads.
 */
async function draw(
  scheme: ColorScheme,
  onSignOut: () => Promise<SignOutOutcome> = neverAnswers,
  email: string | null = ADDRESS,
  onBack: () => void = () => undefined,
  build: BuildIdentity = A_BUILD,
  onDeleteAccount: () => void = () => undefined,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <AccountScreen
        build={build}
        email={email}
        onBack={onBack}
        onDeleteAccount={onDeleteAccount}
        onSignOut={onSignOut}
      />
    </ThemeProvider>,
  );
}

/** The one control on the screen at rest. */
function control(): Drawn {
  return screen.getByRole('button', { name: SIGN_OUT });
}

/**
 * The group a named row stands in.
 *
 * Walked up from the name rather than queried, because a group carries no text
 * of its own where it has no heading and that is exactly the case these tests
 * are about. Three steps: the name sits in the row's body, the body in the row,
 * and the row in its group.
 *
 * @param name - The name of a row in the group.
 * @param what - What the group is, for the message where a step is not there.
 * @returns The group.
 */
function groupOf(name: string, what: string): Drawn {
  const body = drawn(screen.getByText(name).parent, `${what} row body`);
  const row = drawn(body.parent, `${what} row`);
  return drawn(row.parent, `${what} group`);
}

describe.each(SCHEMES)('what the screen states, in %s', (scheme) => {
  it('titles itself Account, in the serif the bar is set in', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(ACCOUNT_TITLE))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });

  it('names the address on a row, at the two steps a row draws', async () => {
    await draw(scheme);

    // The name and the answer under it, which is the same row the You tab is
    // built out of. It was a legend over a figure until 6 September 2026, at
    // two steps this screen was the only surface to use.
    expect(styleOf(screen.getByText(EMAIL))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
    });
    expect(styleOf(screen.getByText(ADDRESS))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
  });

  it('says how the gardener got here as the row’s own answer', async () => {
    await draw(scheme);

    // The screen printed "via google" until 2026-08-12 and said it in a
    // sentence of its own until 6 September 2026. It is a name and an answer
    // now, which is what every other settings row in the product is.
    expect(screen.getByText(SIGNED_IN_WITH)).toBeTruthy();
    expect(styleOf(screen.getByText(GOOGLE))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
    expect(screen.queryByText(/via/u)).toBeNull();
  });

  it('states the fallback where the session names no address', async () => {
    await draw(scheme, neverAnswers, null);

    expect(screen.getByText(NO_ADDRESS)).toBeTruthy();
  });

  it('names the version drawing it, from the identity it was handed', async () => {
    // Finding 1 of the phone walkthrough of 2026-08-17: the captain's handset
    // ran a build four days and six builds behind the trunk and nothing
    // anywhere said so. The figure is asserted against what the supplied
    // identity yields rather than against a string, so a screen that started
    // drawing a constant fails here.
    await draw(scheme, neverAnswers, ADDRESS, () => undefined, A_BUILD);

    expect(styleOf(screen.getByText(VERSION))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
    });
    expect(styleOf(screen.getByText(versionLine(A_BUILD.version)))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
  });

  it('states no build ordinal and no commit, whatever the identity holds', async () => {
    // The captain's instruction of 3 September 2026: the screen states the
    // version of the build rather than "build 47 or build whatever number".
    // Both discarded figures are still handed to the screen, so this fails the
    // day either one finds its way back onto it.
    await draw(scheme, neverAnswers, ADDRESS, () => undefined, A_BUILD);

    expect(screen.queryByText(new RegExp(A_VERSION_CODE, 'u'))).toBeNull();
    expect(screen.queryByText(new RegExp(A_SHORT_COMMIT, 'u'))).toBeNull();
  });

  it('sorts them into what the account is and what the app is, deletion last', async () => {
    await draw(scheme);

    // Two groups and one row under them. The account is what the screen is
    // about, so it opens; the version and the credit are facts about the copy
    // drawing the screen rather than about the account, which is the same
    // question the You tab's own groups are sorted by. The row that ends the
    // account is last, which is what `component-confirm-destructive.html` asks
    // for: no destructive act is ever the first thing on a screen.
    const account = groupOf(EMAIL, 'account');
    const app = groupOf(VERSION, 'app');
    const list = drawn(account.parent, 'list');

    expect(list.children).toHaveLength(3);
    expect(list.children[0]).toBe(account);
    expect(list.children[1]).toBe(app);
    expect(list.children[2]).toBe(
      drawn(
        screen.getByRole('button', { name: new RegExp(DELETE_ACCOUNT_ROW.label, 'u') }),
        'delete row',
      ),
    );
  });

  it('heads the second group and not the first, because the bar has named it', async () => {
    await draw(scheme);

    // A heading reading `Account` under a bar reading `Account` is the screen
    // saying its own name twice, which is what the captain's playtest of 5
    // September asked for the opposite of. So the first group opens on its own
    // rows, and the one under it takes the heading that tells the two apart.
    expect(groupOf(EMAIL, 'account').children).toHaveLength(2);
    expect(styleOf(screen.getByText(APP))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.labelSmall.size,
    });
    expect(groupOf(VERSION, 'app').children[0]).toBe(screen.getByText(APP));
  });

  it('states the absence where no copy names a version at all', async () => {
    await draw(scheme, neverAnswers, ADDRESS, () => undefined, NO_BUILD);

    expect(screen.getByText(NO_VERSION)).toBeTruthy();
  });

  it('carries one way back, at the target floor', async () => {
    const back = vi.fn();
    await draw(scheme, neverAnswers, ADDRESS, back);

    const control_ = screen.getByRole('button', { name: BACK_TO_YOU });
    expect(styleOf(control_)).toMatchObject({
      height: tokens.touch.min,
      width: tokens.touch.min,
    });

    await userEvent.press(control_);
    expect(back).toHaveBeenCalledTimes(1);
  });
});

describe.each(SCHEMES)('the credit the weather data is owed, in %s', (scheme) => {
  /**
   * It is the whole of what the notices screen left behind.
   *
   * That screen went on 3 September 2026 on the captain's instruction, and the
   * one obligation it was the only answer to is this: the Open-Meteo
   * measurements are published under CC BY 4.0 by the national weather services
   * behind them, and that licence asks for the credit wherever the work is
   * shown. `attribution-copy.ts` holds the reading behind the other three
   * things that screen named and `docs/licensing.md` holds the whole of it.
   */
  it('names the source and the terms it is published under', async () => {
    await draw(scheme);

    expect(screen.getByText(WEATHER_SOURCE)).toBeTruthy();
    expect(screen.getByText(WEATHER_SOURCE_TERMS)).toBeTruthy();
  });

  it('keeps the terms under the row, which no other row on the screen does', async () => {
    // The one sentence this surface still draws. The licence asks for the
    // source and the terms together, so those words are the credit rather than
    // an explanation of the row over them, which is what every other sentence
    // on this screen was and why the others went.
    await draw(scheme);

    const app = groupOf(VERSION, 'app');
    const credit = drawn(
      drawn(screen.getByText(WEATHER_DATA).parent, 'credit body').parent,
      'credit row',
    );

    expect(app.children).toHaveLength(3);
    expect(app.children[2]).toBe(credit);
    expect(styleOf(screen.getByText(WEATHER_SOURCE_TERMS))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
  });

  it('states it rather than promising a screen behind it', async () => {
    // The mark follows the handler, so a row here would draw a chevron and a
    // chevron says the screen changes. There is nothing left for it to change
    // to, and the credit is met by being read rather than by being opened.
    await draw(scheme);

    expect(styleOf(screen.getByText(WEATHER_DATA))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
    });
    expect(screen.queryByRole('button', { name: new RegExp(WEATHER_SOURCE, 'u') })).toBeNull();
  });
});

describe.each(SCHEMES)('the control, in %s', (scheme) => {
  it('is the outlined control and not the quiet one', async () => {
    await draw(scheme);

    // A boundary rather than a fill, full width, at the touch scale's control
    // step. It was the quiet control until 2026-08-12: text on the canvas,
    // underlined, at the smallest height in the set, for the one act in the
    // product that undoes everything at once.
    expect(styleOf(control())).toMatchObject({
      alignSelf: 'stretch',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      minHeight: tokens.touch.control,
    });
    expect(styleOf(control())).not.toHaveProperty('backgroundColor');
  });

  it('takes the type step the card gives a secondary label, one under the choice', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(SIGN_OUT))).toMatchObject({
      color: color('action.secondaryLabel', scheme),
      fontSize: tokens.type.scale.titleSmall.size,
    });
  });
});

describe.each(SCHEMES)('the screen while the sign-out runs, in %s', (scheme) => {
  it('steps the surface along the paper ramp and turns the label into a verb', async () => {
    await draw(scheme);

    await userEvent.press(control());

    // A boundary control has no fill to step, so the same rule reads on the
    // paper ramp: the surface goes from the canvas to `bg.sunken`, one step,
    // and the outline and the label do not move.
    const running = screen.getByRole('button', { name: new RegExp(SIGNING_YOU_OUT, 'u') });
    expect(styleOf(running)).toMatchObject({ backgroundColor: color('bg.sunken', scheme) });
    expect(screen.queryByText(SIGN_OUT)).toBeNull();
  });

  it('says it is busy, and answers no second press', async () => {
    const ending = vi.fn(neverAnswers);
    await draw(scheme, ending);

    await userEvent.press(control());
    const running = screen.getByRole('button', { name: new RegExp(SIGNING_YOU_OUT, 'u') });
    expect(running.props['accessibilityState']).toMatchObject({ busy: true, disabled: true });

    // Pressing twice would start a second sign-out against a session the first
    // one is already ending.
    await userEvent.press(running);
    expect(ending).toHaveBeenCalledTimes(1);
  });

  it('leaves the rows above it alone, because they are all still true', async () => {
    await draw(scheme);

    await userEvent.press(control());

    expect(screen.getByText(ADDRESS)).toBeTruthy();
    expect(screen.getByText(GOOGLE)).toBeTruthy();
  });
});

describe.each(SCHEMES)('the screen when the sign-out will not happen, in %s', (scheme) => {
  /** A sign-out the session half refused. */
  const refuses = (): Promise<SignOutOutcome> =>
    Promise.resolve<SignOutOutcome>({ kind: 'failed', message: STILL_SIGNED_IN });

  it('says it as a ruled late card with the agent’s own heading', async () => {
    await draw(scheme, refuses);

    await userEvent.press(control());

    expect(screen.getByText(COULD_NOT_SIGN_YOU_OUT)).toBeTruthy();
    expect(screen.getByText(STILL_SIGNED_IN)).toBeTruthy();
    // The late hue rather than the raised paper a card is drawn on, because a
    // failure that borrows a card's own surface and boundary reads as one more
    // thing in the list rather than as something that went wrong.
    expect(
      styleOf(drawn(screen.getByText(COULD_NOT_SIGN_YOU_OUT).parent, 'failure')),
    ).toMatchObject({
      backgroundColor: color('status.late.surface', scheme),
      borderColor: color('status.late.line', scheme),
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    });
  });

  it('says it above the control, because the control is the action it offers', async () => {
    await draw(scheme, refuses);

    await userEvent.press(control());

    const card = drawn(screen.getByText(COULD_NOT_SIGN_YOU_OUT).parent, 'failure');
    // The shell the message is carried in rather than the card itself, because
    // a message leaves on its own and under a finger, so what the foot holds is
    // the thing that travels and the card is what it carries.
    const shell = screen.getByTestId(MESSAGE_SHELL_ID);
    const foot = drawn(shell.parent, 'foot');
    expect(foot.children).toHaveLength(2);
    expect(foot.children[0]).toBe(shell);
    expect(foot.children[1]).toBe(control());
    expect(drawn(card.parent, 'message shell')).toBe(shell);
  });

  it('clears it when a later attempt gets further', async () => {
    let refused = true;
    await draw(scheme, () => {
      const outcome: SignOutOutcome = refused
        ? { kind: 'failed', message: STILL_SIGNED_IN }
        : { kind: 'signed-out', note: null };
      refused = false;
      return Promise.resolve(outcome);
    });

    await userEvent.press(control());
    expect(screen.getByText(COULD_NOT_SIGN_YOU_OUT)).toBeTruthy();

    await userEvent.press(control());
    expect(screen.queryByText(COULD_NOT_SIGN_YOU_OUT)).toBeNull();
  });
});

describe.each(SCHEMES)('the row that ends the account, in %s', (scheme) => {
  /** What a screen reader calls it, which `PickRow` builds out of both lines. */
  const ROW = `${DELETE_ACCOUNT_ROW.label}, ${DELETE_ACCOUNT_ROW.under}`;

  it('is the last row of the screen, under everything it has just stated', async () => {
    // `component-confirm-destructive.html`: no destructive act is ever the first
    // thing on a screen. It is a row of this screen rather than of the You tab
    // for the reason the control under it is here, which the screen states in
    // full: a control with that reach behind the shape a gardener has been
    // tapping to change their units is a trap.
    await draw(scheme);

    expect(screen.getByText(DELETE_ACCOUNT_ROW.label)).toBeTruthy();
    expect(screen.getByText(DELETE_ACCOUNT_ROW.under)).toBeTruthy();
  });

  it('states the consequence rather than counting it', async () => {
    // A row that counted would be a row whose second line changed every time a
    // plant was sown. The counts are on the screen it opens.
    await draw(scheme);

    expect(DELETE_ACCOUNT_ROW.under).not.toMatch(/\d/u);
  });

  it('opens the confirmation rather than deleting anything itself', async () => {
    // The whole of the captain's ruling of 24 August 2026 rests on this row
    // opening a screen: nothing anywhere may delete on one press.
    const opened: number[] = [];
    await draw(
      scheme,
      neverAnswers,
      ADDRESS,
      () => undefined,
      A_BUILD,
      () => {
        opened.push(1);
      },
    );

    await userEvent.press(screen.getByRole('button', { name: ROW }));

    expect(opened).toHaveLength(1);
  });
});

describe('the screen when the sign-out never answers', () => {
  /**
   * One palette rather than both, unlike every describe above it.
   *
   * Those assert a colour, and every colour on this screen swaps ends between
   * the two. Nothing here is a colour: what is measured is whether a control
   * came back and whether a card was drawn at all, and neither answer can differ
   * by palette.
   */
  const SCHEME: ColorScheme = 'light';

  /** What reached `apps/app/src/log.ts` while a case ran. */
  let logged: string[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    logged = [];
    vi.spyOn(console, 'warn').mockImplementation((line: unknown) => {
      logged.push(String(line));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /**
   * The gardener, pressing on this case's own clock.
   *
   * A press waits on a `setTimeout` between its parts, so the default instance
   * never resolves while the clock is frozen. Block-bodied because
   * `advanceTimersByTime` answers with the whole of `vi` and the callback
   * answers nothing.
   */
  function gardener(): ReturnType<typeof userEvent.setup> {
    return userEvent.setup({
      advanceTimers: (delay: number) => {
        vi.advanceTimersByTime(delay);
      },
    });
  }

  /** The call the route really hands this screen: a wedged sign-out, bounded. */
  function neverSettles(): () => Promise<SignOutOutcome> {
    return withinTheWaitBudget(() => new Promise<SignOutOutcome>(() => undefined));
  }

  it('gives the control back once the wait has run out', async () => {
    // `performSignOut` reaches two native calls and neither takes a signal, so
    // without the bound this control says *Signing you out* for the life of the
    // process and there is no way off it. The release is the way back: the next
    // press is the honest retry.
    await draw(SCHEME, neverSettles());
    const user = gardener();

    await user.press(control());
    expect(screen.getByRole('button', { name: new RegExp(SIGNING_YOU_OUT, 'u') })).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    });

    expect(screen.queryByText(SIGNING_YOU_OUT)).toBeNull();
    expect(control().props['accessibilityState']).toMatchObject({ busy: false, disabled: false });
  });

  it('draws no failure card, because nothing has failed', async () => {
    // The sign-out underneath is still running and may yet end the session, and
    // the reason the budget answers with is a maintainer line. Drawing it would
    // put a maintainer's sentence on a gardener's surface and would say
    // something failed when nothing has.
    await draw(SCHEME, neverSettles());
    const user = gardener();

    await user.press(control());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    });

    expect(screen.queryByText(COULD_NOT_SIGN_YOU_OUT)).toBeNull();
    expect(screen.queryByText(SIGN_OUT_NOT_ANSWERED)).toBeNull();
  });

  it('writes the reason to the log instead, as the deletion path already does', async () => {
    await draw(SCHEME, neverSettles());
    const user = gardener();

    await user.press(control());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(WRITE_TIMEOUT_MS);
    });

    expect(logged).toContain(`trellis: sign-out: ${SIGN_OUT_NOT_ANSWERED}`);
  });

  it('still says a session that really refused, on the card it always drew', async () => {
    // The two arrive in the same shape and only one of them is a failure. This
    // is the half that must not move.
    await draw(SCHEME, () =>
      Promise.resolve<SignOutOutcome>({ kind: 'failed', message: STILL_SIGNED_IN }),
    );
    const user = gardener();

    await user.press(control());

    expect(screen.getByText(COULD_NOT_SIGN_YOU_OUT)).toBeTruthy();
    expect(screen.getByText(STILL_SIGNED_IN)).toBeTruthy();
    expect(logged).toHaveLength(0);
  });
});
