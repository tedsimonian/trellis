import { render, screen, userEvent } from '@testing-library/react-native';
import { LEAF_BLADE_PATH, MARK_COLOURS, leafTransform } from '@trellis/app-mark';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import type { SignInOutcome } from '../google-auth';
import { SIGN_IN_STAYED } from '../removal/copy';
import {
  CONTINUE_WITH_GOOGLE,
  COULD_NOT_SIGN_YOU_IN,
  FIRST_RUN_NOTE,
  FIRST_RUN_PROMISE,
  FIRST_RUN_TITLE,
  RETURNING_PROVIDER_LINE,
  RETURNING_TITLE,
  SIGNING_YOU_IN,
} from '../sign-in/copy';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { APP_MARK_ID, APP_MARK_SIZE } from '../ui/app-mark';
import { drawn, styleOf, type Drawn } from '../ui/drawn.test-helper';
import { GOOGLE_MARK_ID } from '../ui/google-button';
import { MESSAGE_SHELL_ID } from '../ui/message';
import { SignInScreen } from './sign-in-screen';

/**
 * The sign-in screen, held to the card that states it.
 *
 * `screens-sign-in.html` draws this screen four times: a first run and somebody
 * whose phone has signed in before, both at rest, then the same screen while the
 * sign-in runs and the same screen when it did not happen. Until 2026-08-11 the
 * app drew neither variant, and `app.tsx` carried a comment saying the sign-in
 * surface sat outside the design system on purpose. This file is what stops that
 * drifting back: every value asserted here is read from `@trellis/design-tokens`
 * rather than typed, so a token that moves in the system moves the test with it
 * and a screen that stops following the system fails rather than merely looking
 * wrong.
 *
 * The one exception is the control itself, which since 13 August 2026 is
 * Google's own button rather than this system's primary. Nothing this system
 * owns states any figure on it, so its geometry, its colours and its face are
 * held in `ui/google-button.test.tsx` against Google's published specification
 * instead. What is asserted here is only that this screen reaches for that
 * control and never for the product's own fill.
 *
 * All four drawings and both palettes, because a state nobody draws is a state
 * nobody has checked. The working state is here for a harder reason than
 * symmetry: it replaced a disabled control drawing `action.primaryLabel` on
 * `border.strong`, which measured 1.59:1 and was the whole of what a gardener
 * saw for as long as a sign-in takes.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone reserves for its own navigation, swapped per test. */
const device = vi.hoisted<{ insets: EdgeInsets }>(() => ({
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
}));

/**
 * The phone's own insets, stated rather than measured.
 *
 * `vitest-native` replaces this module wholesale and its `useSafeAreaInsets`
 * answers from its own fixed state rather than from the context, so a provider
 * around the tree changes nothing. Replacing the hook is the only way a test can
 * say what the device reserved, and what it reserved is exactly what the figure
 * under the control has to be measured from.
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => device.insets,
}));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen in a palette
 * it names.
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

/**
 * A phone that reserves nothing for itself, which is what lets a test read the
 * card's own figure back from under the control rather than the sum of it and
 * whatever the device asked for.
 */
const NO_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 0 };

/**
 * A phone with a gesture bar along the bottom, at the inset Android reports for
 * one. The figure is the device's, not the design system's, which is the whole
 * point of reading it rather than typing a number under the control.
 */
const GESTURE_BAR_INSETS: EdgeInsets = { top: 0, left: 0, right: 0, bottom: 34 };

/** What the screen should then leave under the control: the device's, then the card's. */
const OVER_A_GESTURE_BAR = GESTURE_BAR_INSETS.bottom + tokens.space.md;

/** A sign-in that never answers, for the tests that only read the drawing. */
function neverAnswers(): Promise<SignInOutcome> {
  return new Promise<SignInOutcome>(() => undefined);
}

/**
 * Draws the screen in one palette and one variant.
 *
 * @param scheme - The palette to draw it in.
 * @param returning - True for the gardener who has signed in on this phone before.
 * @param onSignIn - What the button does, where a test is watching for it.
 */
async function drawSignIn(
  scheme: ColorScheme,
  returning: boolean,
  onSignIn: () => Promise<SignInOutcome> = neverAnswers,
  insets: EdgeInsets = NO_INSETS,
  landingNote: string | null = null,
): Promise<void> {
  palette.scheme = scheme;
  device.insets = insets;
  await render(
    <ThemeProvider>
      <SignInScreen landingNote={landingNote} onSignIn={onSignIn} returning={returning} />
    </ThemeProvider>,
  );
}

/**
 * The element carrying a line of the screen's prose.
 *
 * @param text - The line, as the copy module states it.
 * @returns That element.
 */
function line(text: string): Drawn {
  return screen.getByText(text);
}

/** The one control on the screen. */
function control(): Drawn {
  return screen.getByRole('button', { name: CONTINUE_WITH_GOOGLE });
}

/**
 * The first element above one on the drawn tree whose style names a key.
 *
 * The screen nests a scroll view between its canvas and its prose, so a fixed
 * walk up the tree would be a claim about the container rather than about the
 * canvas. This finds the canvas by the one thing that identifies it.
 *
 * @param from - Where to start walking, which is a line of the prose.
 * @param key - The style key to look for, such as `backgroundColor`.
 * @returns The first ancestor carrying it.
 * @throws {Error} When nothing above the element states it.
 */
function ancestorStyled(from: Drawn, key: string): Drawn {
  for (let node = from.parent; node !== null; node = node.parent) {
    if (key in styleOf(node)) return node;
  }
  throw new Error(`Nothing above the element states \`${key}\`.`);
}

/**
 * The mark at the top of the screen.
 *
 * Found with hidden elements included, because the mark hides itself from a
 * screen reader on purpose: the title beside it is the word Trellis, and a
 * label here would read the product's name out twice.
 *
 * @returns The drawing itself, inside the box that carries the identifier.
 */
function mark(): Drawn {
  const box = screen.getByTestId(APP_MARK_ID, { includeHiddenElements: true });
  return drawn(box.children[0], 'app mark');
}

/**
 * Every shape the mark draws, at whatever depth it draws it.
 *
 * The leaf sits under a transform group and its mask sits under a `Defs`, so a
 * check that the drawing is the one the brand publishes has to walk rather than
 * read one level.
 *
 * @param from - Where to start walking, which is the drawing itself.
 * @returns Every element beneath it.
 */
function shapes(from: Drawn): readonly Drawn[] {
  const found: Drawn[] = [];
  for (const child of from.children) {
    if (typeof child === 'string') continue;
    found.push(child, ...shapes(child));
  }
  return found;
}

describe.each(SCHEMES)('the first run, in %s', (scheme) => {
  it('says the product name, what it does, and nothing else it could be asked', async () => {
    await drawSignIn(scheme, false);

    expect(line(FIRST_RUN_TITLE)).toBeTruthy();
    expect(line(FIRST_RUN_PROMISE)).toBeTruthy();
    expect(line(FIRST_RUN_NOTE)).toBeTruthy();
    // The card's own table says there is no path past this screen and that a
    // second provider is deferred, so one control is the whole of it.
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByText(RETURNING_PROVIDER_LINE)).toBeNull();
  });

  it('sets the title in the serif, at the step the card sets it at', async () => {
    await drawSignIn(scheme, false);

    // A display step, so the family is read off the scale as well as the size.
    // The family is what the assertion is really for: an unregistered face
    // substitutes rather than failing, so a title drawn in the platform sans
    // looks nearly right and is wrong.
    expect(styleOf(line(FIRST_RUN_TITLE))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayLarge.size,
      lineHeight: tokens.type.scale.displayLarge.lineHeight,
    });
  });

  it('sets the promise at the reading size, one step down the ink ramp', async () => {
    await drawSignIn(scheme, false);

    expect(styleOf(line(FIRST_RUN_PROMISE))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyLarge.size,
    });
  });

  it('sets the note under the control muted and centred', async () => {
    await drawSignIn(scheme, false);

    expect(styleOf(line(FIRST_RUN_NOTE))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      textAlign: 'center',
    });
  });

  it('draws the canvas out to the screen edge and insets the block by the gutter', async () => {
    await drawSignIn(scheme, false);

    // Two blocks and not one, since the reading column started capping: the
    // canvas is the app's own ground and runs the whole screen at every width,
    // and the gutter is on the block that stops growing at 412. Where the two
    // were one view the surplus either side of a capped block would have been
    // bare rather than canvas.
    expect(styleOf(ancestorStyled(line(FIRST_RUN_TITLE), 'backgroundColor'))).toMatchObject({
      backgroundColor: color('bg.canvas', scheme),
    });
    expect(styleOf(ancestorStyled(line(FIRST_RUN_TITLE), 'paddingHorizontal'))).toMatchObject({
      paddingHorizontal: tokens.layout.screenGutter,
    });
  });

  it('spaces the stage the way the card steps it, every step off the scale', async () => {
    await drawSignIn(scheme, false);

    // The card sets 24 above and below the stage, 16 between the mark and the
    // title, and 12 between the title and the line under it. Every one of the
    // three is a step of the spacing scale, so every one is read off it.
    expect(styleOf(ancestorStyled(line(FIRST_RUN_TITLE), 'justifyContent'))).toMatchObject({
      justifyContent: 'center',
      paddingVertical: tokens.space.lg,
    });
    expect(styleOf(line(FIRST_RUN_TITLE))).toMatchObject({ marginTop: tokens.space.md });
    expect(styleOf(line(FIRST_RUN_PROMISE))).toMatchObject({ marginTop: tokens.space.sm });
  });

  it('steps the space under the control the way the card steps it', async () => {
    await drawSignIn(scheme, false);

    // One gap of 12 between the control and whatever is said about it, and 16
    // under the lot. The frame this is drawn in reserves nothing at the bottom,
    // so the figure read back here is the card's alone.
    expect(styleOf(ancestorStyled(line(FIRST_RUN_NOTE), 'gap'))).toMatchObject({
      gap: tokens.space.sm,
      paddingBottom: tokens.space.md,
    });
  });

  it('measures that step from the gesture bar rather than from the edge of the glass', async () => {
    await drawSignIn(scheme, false, neverAnswers, GESTURE_BAR_INSETS);

    expect(styleOf(ancestorStyled(line(FIRST_RUN_NOTE), 'gap'))).toMatchObject({
      paddingBottom: OVER_A_GESTURE_BAR,
    });
  });

  it('draws Google’s own control here, and never the product’s own fill', async () => {
    await drawSignIn(scheme, false);

    // The one control in the product this design system does not draw. Google's
    // branding rules govern the whole button, not its mark alone, and following
    // them is required for app verification, so `action.primaryFill` is refused
    // here by Google's own Don't column. `ui/google-button.test.tsx` holds every
    // figure; this only proves the screen reaches for that control.
    expect(screen.getByTestId(GOOGLE_MARK_ID, { includeHiddenElements: true })).toBeTruthy();
    expect(styleOf(control())['backgroundColor']).not.toBe(color('action.primaryFill', scheme));
  });

  it('draws the mark at the size the card marks the screen with', async () => {
    await drawSignIn(scheme, false);

    expect(mark().props).toMatchObject({ height: APP_MARK_SIZE, width: APP_MARK_SIZE });
  });

  it('draws the leaf the brand publishes, and no trellis behind it', async () => {
    await drawSignIn(scheme, false);

    // The blade, its fill and the transform that places it are read from
    // `@trellis/app-mark`, which is the same source `splash-mark.svg` is written
    // from. Asserting them here is what stops the screen quietly acquiring a
    // second drawing of the leaf.
    const blade = shapes(mark()).filter((shape) => shape.props['d'] === LEAF_BLADE_PATH);
    expect(blade).toHaveLength(1);
    expect(drawn(blade[0], 'the blade').props['fill']).toBe(MARK_COLOURS.leaf);
    expect(drawn(drawn(blade[0], 'the blade').parent, 'its group').props['transform']).toBe(
      leafTransform(),
    );
    // The captain settled this slot on the leaf alone on 2026-08-12: a sign-in
    // screen is already drawn on the product's paper, so a trellis behind the
    // leaf would be wallpaper. The battens are a stroke in the paper ramp, and
    // nothing on this screen may draw one.
    for (const shape of shapes(mark())) {
      expect(shape.props['stroke']).not.toBe(MARK_COLOURS.batten);
      expect(shape.props['fill']).not.toBe(MARK_COLOURS.ground);
    }
  });

  it('dims the drawing in the dark palette rather than repainting it', async () => {
    await drawSignIn(scheme, false);

    // What `foundations-dark-theme.html` says about a picture, and what
    // `splash-mark-dark.svg` already does with this same leaf.
    expect(mark().props['opacity']).toBe(tokens.theme.sceneOpacity[scheme]);
  });
});

describe.each(SCHEMES)('the gardener who has signed in before, in %s', (scheme) => {
  it('says welcome back and names the provider they used', async () => {
    await drawSignIn(scheme, true);

    expect(line(RETURNING_TITLE)).toBeTruthy();
    expect(line(RETURNING_PROVIDER_LINE)).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('drops the first-run prose, which is not what somebody returning needs', async () => {
    await drawSignIn(scheme, true);

    expect(screen.queryByText(FIRST_RUN_TITLE)).toBeNull();
    expect(screen.queryByText(FIRST_RUN_PROMISE)).toBeNull();
    expect(screen.queryByText(FIRST_RUN_NOTE)).toBeNull();
  });

  it('states the provider on the resting band, not as another line of prose', async () => {
    await drawSignIn(scheme, true);

    const band = drawn(line(RETURNING_PROVIDER_LINE).parent, 'resting band');
    expect(styleOf(band)).toMatchObject({
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    });
    expect(styleOf(line(RETURNING_PROVIDER_LINE))).toMatchObject({
      color: color('status.rest.ink', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
    });
  });

  it('draws the same mark and the same one control as a first run', async () => {
    await drawSignIn(scheme, true);

    expect(mark()).toBeTruthy();
    expect(control()).toBeTruthy();
  });
});

describe.each(SCHEMES)('the screen while the sign-in runs, in %s', (scheme) => {
  it('draws the working state rather than greying the control out', async () => {
    await drawSignIn(scheme, false);

    await userEvent.press(control());

    // The label is a verb and the control still says Google's name in Google's
    // own colours. What it must never be again is `action.primaryLabel` on
    // `border.strong`, which the disabled drawing gave it: 1.59:1, below every
    // floor in `sunlight.floors` bar the decorative one. Which colours the
    // running control draws is `ui/google-button.test.tsx`; this proves the
    // screen puts it into that state at all.
    const running = screen.getByRole('button', { name: new RegExp(SIGNING_YOU_IN, 'u') });
    expect(running).toBeTruthy();
    expect(screen.queryByText(CONTINUE_WITH_GOOGLE)).toBeNull();
  });

  it('says it is busy rather than shut, and answers no second press', async () => {
    const started = vi.fn(neverAnswers);
    await drawSignIn(scheme, false, started);

    await userEvent.press(control());
    const running = screen.getByRole('button', { name: new RegExp(SIGNING_YOU_IN, 'u') });
    // Busy as well as shut, which is what `component-sign-out.html` asks for by
    // name: the flag says the control cannot be pressed and `busy` says why, so
    // the state is announced and not only drawn. A second press would otherwise
    // start a second sign-in behind the first.
    expect(running.props['accessibilityState']).toMatchObject({ busy: true, disabled: true });

    await userEvent.press(running);
    expect(started).toHaveBeenCalledTimes(1);
  });

  it('keeps the promise under the control while it runs', async () => {
    await drawSignIn(scheme, false);

    await userEvent.press(control());

    expect(line(FIRST_RUN_NOTE)).toBeTruthy();
  });
});

describe.each(SCHEMES)('what the screen says when a sign-in does not finish, in %s', (scheme) => {
  /** What Supabase or Play Services said went wrong. */
  const MESSAGE = 'Google returned no ID token. Check the web client id.';

  /** A sign-in that answers with that. */
  const refuses = (): Promise<SignInOutcome> =>
    Promise.resolve<SignInOutcome>({ kind: 'failed', message: MESSAGE });

  it('gives the failure the agent’s own heading and the platform’s own reason', async () => {
    await drawSignIn(scheme, false, refuses);

    await userEvent.press(control());

    expect(line(COULD_NOT_SIGN_YOU_IN)).toBeTruthy();
    expect(line(MESSAGE)).toBeTruthy();
  });

  it('draws it as the card the states card rules in the late colour', async () => {
    await drawSignIn(scheme, false, refuses);

    await userEvent.press(control());

    // The late hue rather than the raised paper a card is drawn on, because a
    // failure that borrows a card's own surface, corner and boundary is a
    // failure that reads as one more thing in the list.
    expect(styleOf(drawn(line(COULD_NOT_SIGN_YOU_IN).parent, 'failure card'))).toMatchObject({
      backgroundColor: color('status.late.surface', scheme),
      borderColor: color('status.late.line', scheme),
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
      borderRadius: tokens.radius.sm,
    });
  });

  it('says it above the control, because the control underneath is the retry', async () => {
    await drawSignIn(scheme, false, refuses);

    await userEvent.press(control());

    // A reason printed after the only thing that can act on it is a reason read
    // too late. The card carries no second control of its own for the same
    // reason: the primary below it is already the retry.
    const card = drawn(line(COULD_NOT_SIGN_YOU_IN).parent, 'failure card');
    // The shell the message is carried in rather than the card itself, because
    // a message leaves on its own and under a finger, so what the foot holds is
    // the thing that travels and the card is what it carries.
    const shell = screen.getByTestId(MESSAGE_SHELL_ID);
    const foot = ancestorStyled(shell, 'gap');
    // Three things in the foot on a first run that did not sign in: the
    // failure, the control, and the promise, in that order.
    expect(foot.children).toHaveLength(3);
    expect(foot.children[0]).toBe(shell);
    expect(foot.children[1]).toBe(control());
    expect(ancestorStyled(card, 'opacity')).toBe(shell);
  });

  it('keeps the promise under the control, which no longer shares a slot with it', async () => {
    await drawSignIn(scheme, false, refuses);

    await userEvent.press(control());

    // The two shared one line until 2026-08-12, when the failure moved above
    // the control. Both are true at once and both are drawn.
    expect(line(FIRST_RUN_NOTE)).toBeTruthy();
  });

  it('says nothing at all when the gardener simply closed the account chooser', async () => {
    await drawSignIn(scheme, false, () => Promise.resolve({ kind: 'cancelled' }));

    await userEvent.press(control());

    expect(line(FIRST_RUN_NOTE)).toBeTruthy();
    expect(screen.queryByText(COULD_NOT_SIGN_YOU_IN)).toBeNull();
  });
});

describe('what a sign-out can leave behind for this screen', () => {
  /** The half of a sign-out that can fail after the session has already gone. */
  const NOTE = 'I signed you out, but Google still remembers this account on this phone.';

  it('says it on the band, in place of the provider line', async () => {
    // `component-sign-out.html` names this hole: by the time there is something
    // to say, the account screen that would say it has been replaced. Both
    // sentences are one statement about the account this phone last used, and
    // the band holds one of them, so the more specific of the two wins.
    await drawSignIn('light', true, neverAnswers, NO_INSETS, NOTE);

    expect(line(NOTE)).toBeTruthy();
    expect(screen.queryByText(RETURNING_PROVIDER_LINE)).toBeNull();
  });

  it('leaves the provider line alone when a sign-out left nothing', async () => {
    await drawSignIn('light', true);

    expect(line(RETURNING_PROVIDER_LINE)).toBeTruthy();
  });

  it('says a deletion’s own note on the first run variant, where there is no returning phone left', async () => {
    // The one case a band gated on `returning` alone would swallow whole.
    // Deleting an account ends the session and clears the Google account on
    // this phone in one act, so `hasPreviousSignIn` answers false by the time
    // this screen mounts, and the sentence the product owes that gardener is
    // the only thing there is to say. See `deleteAccount` in `removal/write.ts`.
    await drawSignIn('light', false, neverAnswers, NO_INSETS, SIGN_IN_STAYED);

    expect(line(SIGN_IN_STAYED)).toBeTruthy();
    expect(screen.queryByText(RETURNING_PROVIDER_LINE)).toBeNull();
    // Still the first run variant in every other respect, because that is what
    // a phone with no account on it is.
    expect(line(FIRST_RUN_TITLE)).toBeTruthy();
    expect(line(FIRST_RUN_NOTE)).toBeTruthy();
  });
});
