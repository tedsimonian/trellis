import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import type { BuildIdentity } from '../build-identity';
import { NOTICES_CAPTION, NOTICES_TITLE } from '../notices/copy';
import { DELETE_ACCOUNT_ROW } from '../removal/copy';
import { STILL_SIGNED_IN, type SignOutOutcome } from '../sign-out';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, styleOf, type Drawn } from '../ui/drawn.test-helper';
import {
  ACCOUNT_TITLE,
  BACK_TO_YOU,
  COULD_NOT_SIGN_YOU_OUT,
  NO_ADDRESS,
  NO_BUILD_NUMBER,
  NO_COMMIT,
  SIGNED_IN_AS,
  SIGNED_IN_WITH_GOOGLE,
  SIGNING_YOU_OUT,
  SIGN_OUT,
  THIS_BUILD,
  buildLine,
  commitLine,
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

/**
 * A build, as the phone would read one.
 *
 * Supplied rather than read, which is the whole point of the screen taking it as
 * a prop: the two figures come off `expo-application` and the Expo manifest on a
 * device, and a test that could only assert a constant would pass on a screen
 * that had stopped reading either.
 */
const A_BUILD: BuildIdentity = {
  versionCode: '19',
  commit: '88f28ab5ea39108ade978de2d0d1adeedf0ece76',
};

/** A copy with no build behind it at all, which is what a browser draws. */
const NO_BUILD: BuildIdentity = { versionCode: null, commit: null };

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
 * @param onOpenNotices - Where the notices row leads.
 * @param onDeleteAccount - Where the last row leads.
 */
async function draw(
  scheme: ColorScheme,
  onSignOut: () => Promise<SignOutOutcome> = neverAnswers,
  email: string | null = ADDRESS,
  onBack: () => void = () => undefined,
  build: BuildIdentity = A_BUILD,
  onOpenNotices: () => void = () => undefined,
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
        onOpenNotices={onOpenNotices}
        onSignOut={onSignOut}
      />
    </ThemeProvider>,
  );
}

/** The one control on the screen at rest. */
function control(): Drawn {
  return screen.getByRole('button', { name: SIGN_OUT });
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

  it('names the address under a legend, at the steps the card sets them', async () => {
    await draw(scheme);

    expect(styleOf(screen.getByText(SIGNED_IN_AS))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.label.size,
    });
    expect(styleOf(screen.getByText(ADDRESS))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
    });
  });

  it('says how the gardener got here in a sentence, not in the provider’s own word', async () => {
    await draw(scheme);

    // The screen printed "via google" until 2026-08-12, which is a machine's
    // word for it. This is the sentence the sign-in screen already uses.
    expect(styleOf(screen.getByText(SIGNED_IN_WITH_GOOGLE))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
    expect(screen.queryByText(/via/u)).toBeNull();
  });

  it('states the fallback where the session names no address', async () => {
    await draw(scheme, neverAnswers, null);

    expect(screen.getByText(NO_ADDRESS)).toBeTruthy();
  });

  it('names the build drawing it, from the identity it was handed', async () => {
    // Finding 1 of the phone walkthrough of 2026-08-17: the captain's handset
    // ran a build four days and six builds behind `develop` and nothing
    // anywhere said so. Both figures are asserted against what the supplied
    // identity yields rather than against a string, so a screen that started
    // drawing a constant fails here.
    await draw(scheme, neverAnswers, ADDRESS, () => undefined, A_BUILD);

    expect(styleOf(screen.getByText(THIS_BUILD))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.label.size,
    });
    expect(styleOf(screen.getByText(buildLine(A_BUILD.versionCode)))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
    });
    expect(styleOf(screen.getByText(commitLine(A_BUILD.commit)))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
  });

  it('draws that block in the same shape as the address, under it', async () => {
    await draw(scheme);

    // The card draws one legend-figure-sentence block and leaves the rest of
    // the screen open. This is a second of the same block rather than a new
    // one, and the account is what the screen is about, so it goes first. The
    // notices come third, under the build they are the contents of, and the row
    // that ends the account is last, which is what
    // `component-confirm-destructive.html` asks for: no destructive act is ever
    // the first thing on a screen.
    const address = drawn(screen.getByText(SIGNED_IN_AS).parent, 'address block');
    const list = drawn(address.parent, 'list');
    expect(list.children).toHaveLength(4);
    expect(list.children[0]).toBe(address);
    expect(list.children[1]).toBe(drawn(screen.getByText(THIS_BUILD).parent, 'build block'));
    expect(list.children[2]).toBe(
      drawn(screen.getByRole('button', { name: new RegExp(NOTICES_CAPTION, 'u') }), 'notices row'),
    );
    expect(list.children[3]).toBe(
      drawn(
        screen.getByRole('button', { name: new RegExp(DELETE_ACCOUNT_ROW.label, 'u') }),
        'delete row',
      ),
    );
  });

  it('states the absence where no build stands behind the copy', async () => {
    await draw(scheme, neverAnswers, ADDRESS, () => undefined, NO_BUILD);

    expect(screen.getByText(NO_BUILD_NUMBER)).toBeTruthy();
    expect(screen.getByText(NO_COMMIT)).toBeTruthy();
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

describe.each(SCHEMES)('the notices, which this screen now carries, in %s', (scheme) => {
  /**
   * They were a row on the You tab until 22 August 2026.
   *
   * `component-surfaces.html` sorts that list by what an answer changes, and a
   * licence document has no answer to change, so none of the four groups has a
   * question that puts it there. It reads here instead, under the block that
   * has just named which build is drawing the screen, because the list is a
   * property of the build rather than of the gardener.
   */
  it('names them under the build, as a way through rather than a fact', async () => {
    await draw(scheme);

    expect(screen.getByText(NOTICES_TITLE)).toBeTruthy();
    expect(screen.getByText(NOTICES_CAPTION)).toBeTruthy();
  });

  it('opens them from the row that names them', async () => {
    // `docs/licensing.md` makes a screen listing what the app carries a gate on
    // any public release, and a screen nobody can reach closes nothing. This is
    // the reaching, and it moved with the row.
    const opened = vi.fn();
    await draw(scheme, neverAnswers, ADDRESS, () => undefined, A_BUILD, opened);

    await userEvent.press(screen.getByRole('button', { name: new RegExp(NOTICES_CAPTION, 'u') }));

    expect(opened).toHaveBeenCalledTimes(1);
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
    expect(screen.getByText(SIGNED_IN_WITH_GOOGLE)).toBeTruthy();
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
    expect(
      styleOf(drawn(screen.getByText(COULD_NOT_SIGN_YOU_OUT).parent, 'failure')),
    ).toMatchObject({
      backgroundColor: color('bg.raised', scheme),
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    });
  });

  it('says it above the control, because the control is the action it offers', async () => {
    await draw(scheme, refuses);

    await userEvent.press(control());

    const card = drawn(screen.getByText(COULD_NOT_SIGN_YOU_OUT).parent, 'failure');
    const foot = drawn(card.parent, 'foot');
    expect(foot.children).toHaveLength(2);
    expect(foot.children[0]).toBe(card);
    expect(foot.children[1]).toBe(control());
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
      () => undefined,
      () => {
        opened.push(1);
      },
    );

    await userEvent.press(screen.getByRole('button', { name: ROW }));

    expect(opened).toHaveLength(1);
  });
});
