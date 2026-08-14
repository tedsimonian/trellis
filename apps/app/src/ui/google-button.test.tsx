import { render, screen, userEvent } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { GOOGLE_SANS_FAMILY } from '../bundled-fonts';
import { ThemeProvider } from '../theme';
import { holdDown, styleOf, type Drawn } from './drawn.test-helper';
import { GOOGLE_MARK_ID, GoogleButton } from './google-button';

/**
 * Google's own button, held to Google's own figures.
 *
 * This is the one control in the product the design system does not own, so this
 * is the one drawn test whose fixture is a vendor's published specification
 * rather than a token. Every figure below is written out rather than read from
 * `@trellis/design-tokens`, deliberately and for the same reason the control
 * itself writes them out: three of them land on a token of ours by arithmetic
 * and four land on nothing, and a token that moved must not be able to move a
 * figure Google fixes.
 *
 * It earns a drawn test rather than a pure one because there is nothing here a
 * pure module could hold: the whole of it is geometry, colour and a picture
 * file, and following it is required for app verification. A reviewer holding a
 * screenshot beside Google's spec is the other half of the check, and this half
 * is what fails the build when somebody repaints the control in the product's
 * own fill.
 */

/**
 * What the design system's corrected sign-in card measures, off its own computed
 * style, on 13 August 2026. Google's published figures at the scale of 1.2 the
 * captain chose, and Google's colours unscaled, because a colour has no scale.
 */
const CARD = {
  height: 48,
  radius: 4.8,
  padding: 14.4,
  strokeWidth: 1,
  markSize: 24,
  markGap: 12,
  labelSize: 16.8,
  labelLineHeight: 24,
  labelWeight: '500',
  ink: '#1F1F1F',
  lightFill: '#FFFFFF',
  lightStroke: '#747775',
  darkFill: '#F2F2F2',
  darkStroke: 'transparent',
} as const;

/** Google's Light theme in the light palette, Google's Neutral in the dark one. */
const GOOGLE_THEME = {
  light: { fill: CARD.lightFill, stroke: CARD.lightStroke },
  dark: { fill: CARD.darkFill, stroke: CARD.darkStroke },
} as const;

/** One of the three strings Google permits, which is the one this product uses. */
const LABEL = 'Continue with Google';

/** The verb the label takes while the sign-in it started is running. */
const WORKING_LABEL = 'Signing you in';

/** Both palettes, because Google's theme swaps between them and its ink does not. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** The palette the control is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved, for the same reason every other drawn
 * test fixes it: device storage and the light sensor are proved elsewhere.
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
 * Draws the control in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @param working - Whether the act it started is still running.
 * @param onPress - What pressing it does.
 */
async function drawButton(
  scheme: ColorScheme,
  working = false,
  onPress: () => void = () => undefined,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <GoogleButton
        label={LABEL}
        onPress={onPress}
        working={working}
        workingLabel={WORKING_LABEL}
      />
    </ThemeProvider>,
  );
}

/** The control itself, whichever of its two labels it is carrying. */
function control(name: string = LABEL): Drawn {
  return screen.getByRole('button', { name: new RegExp(name, 'u') });
}

/** Google's mark, which is the one picture file this app draws. */
function mark(): Drawn {
  return screen.getByTestId(GOOGLE_MARK_ID, { includeHiddenElements: true });
}

describe.each(SCHEMES)('the shell, in %s', (scheme) => {
  it('takes Google’s own height, radius and padding, at the scale the captain chose', async () => {
    await drawButton(scheme);

    // The height is a floor rather than a height, and the assertion says so: the
    // label is the one piece of text in this app inside a box that does not grow
    // with it, and the box clips its children to its own corner radius. See the
    // constant, which carries the headroom and the font scale it runs out at.
    expect(styleOf(control())).toMatchObject({
      borderRadius: CARD.radius,
      minHeight: CARD.height,
      paddingHorizontal: CARD.padding,
    });
    expect(styleOf(control())['height']).toBeUndefined();
  });

  it('takes Google’s own theme for this palette, and never the product’s fill', async () => {
    await drawButton(scheme);

    // The rule that settles it is in Google's own Don't column: the standard
    // colour G may not sit on a coloured background other than light, dark or
    // neutral. `action.primaryFill` is neither, in either palette.
    const style = styleOf(control());
    expect(style).toMatchObject({
      backgroundColor: GOOGLE_THEME[scheme].fill,
      borderColor: GOOGLE_THEME[scheme].stroke,
    });
    expect(style['backgroundColor']).not.toBe(color('action.primaryFill', scheme));
  });

  it('keeps the stroke in the box at one, so the control measures the same in both', async () => {
    await drawButton(scheme);

    // Google states the stroke in its colour table rather than in its
    // dimensioned drawing, so it is a property of the colour and has no scale.
    // In the dark palette Google's neutral theme carries no stroke at all, and
    // the border goes clear rather than going away, which is what stops the
    // control changing size between the palettes.
    expect(styleOf(control())).toMatchObject({ borderWidth: CARD.strokeWidth });
  });

  it('draws no pressed state, because there is none to draw', async () => {
    await drawButton(scheme);

    const resting = styleOf(control());
    await holdDown(control());

    // Our pressed state is a step up the ink ramp and there is no ramp on a
    // vendor's white fill; Google publishes none either. The card carries that
    // as the one thing still open, so nothing has been invented in its place and
    // React Native's own default is what stands in.
    expect(styleOf(control())).toStrictEqual(resting);
  });
});

describe.each(SCHEMES)('the mark and the label, in %s', (scheme) => {
  it('draws Google’s own file at Google’s own size, without stretching it', async () => {
    await drawButton(scheme);

    // The published mark is 200 by 204 rather than square, and Google's rules
    // forbid stretching it, so it is contained inside the square box rather than
    // filling it.
    expect(styleOf(mark())).toMatchObject({
      height: CARD.markSize,
      marginRight: CARD.markGap,
      width: CARD.markSize,
    });
    expect(mark().props['resizeMode']).toBe('contain');
  });

  it('sets the label in the bundled Google Sans, at Google’s own metrics', async () => {
    await drawButton(scheme);

    // The family is what the assertion is really for: React Native substitutes
    // a family it cannot find rather than failing, so a label drawn in Roboto
    // looks nearly right and breaks the rule the whole control exists to keep.
    expect(styleOf(screen.getByText(LABEL))).toMatchObject({
      color: CARD.ink,
      fontFamily: GOOGLE_SANS_FAMILY,
      fontSize: CARD.labelSize,
      fontWeight: CARD.labelWeight,
      lineHeight: CARD.labelLineHeight,
    });
  });

  it('keeps Google’s ink in both palettes, because a fill this light takes dark ink', async () => {
    await drawButton(scheme);

    expect(styleOf(screen.getByText(LABEL))['color']).toBe(CARD.ink);
  });
});

describe.each(SCHEMES)('the working state, which is ours and not Google’s, in %s', (scheme) => {
  it('turns the label into a verb and leaves Google’s shell exactly where it was', async () => {
    await drawButton(scheme, true);

    expect(screen.queryByText(LABEL)).toBeNull();
    expect(styleOf(screen.getByText(WORKING_LABEL))['color']).toBe(CARD.ink);
    // The other half of the design system's working rule does not happen here:
    // the fill does not step along a ramp, because the fill is Google's and a
    // fourth fill is refused by its rules by name. So the shell is the resting
    // shell, figure for figure.
    expect(styleOf(control(WORKING_LABEL))).toMatchObject({
      backgroundColor: GOOGLE_THEME[scheme].fill,
      borderColor: GOOGLE_THEME[scheme].stroke,
      borderRadius: CARD.radius,
      minHeight: CARD.height,
    });
  });

  it('says it is busy as well as shut, and answers no second press', async () => {
    const pressed = vi.fn();
    await drawButton(scheme, true, pressed);

    const running = control(WORKING_LABEL);
    expect(running.props['accessibilityState']).toMatchObject({ busy: true, disabled: true });

    await userEvent.press(running);
    expect(pressed).not.toHaveBeenCalled();
  });
});

describe('what pressing it does', () => {
  it('starts the act it was pressed for', async () => {
    const pressed = vi.fn();
    await drawButton('light', false, pressed);

    await userEvent.press(control());

    expect(pressed).toHaveBeenCalledTimes(1);
  });
});
