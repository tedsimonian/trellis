import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import {
  CountedLine,
  DisclosedRegion,
  DisclosureButton,
  OutlineButton,
  QuietButton,
} from './controls';
import { drawn, holdDown, styleOf } from './drawn.test-helper';

/**
 * The shared controls the Tasks screens are built out of, proved against the
 * design system rather than against themselves.
 *
 * Two of them are new surfaces and two are existing ones that grew an optional
 * prop, and the second pair is the reason this file is careful: a screen that
 * does not pass the new prop has to draw exactly what it drew before. The
 * "leads nowhere" cases below are that proof, and they assert the drawn style
 * rather than a snapshot so that a wrong token names itself when it fails.
 */

/** The palette every case below is drawn in, and read against. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a control at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a colour is the half of this the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the disclosure says while the reason is hidden. */
const WHY = 'Why under cover?';

/** The reason it opens. */
const REASON = 'Frost is forecast for Thursday night.';

/** The label the outline control carries in the system's own example. */
const ADD_A_NOTE = 'Add a note about the garden';

/** The label the way out carries. */
const SIGN_OUT = 'Sign out';

/** The count the season is holding back, in the words the card writes it in. */
const COUNT = '20 more things before September';

/**
 * Draws one control on its own.
 *
 * @param surface - The control.
 * @param scheme - The palette to draw it in.
 */
async function draw(surface: React.JSX.Element, scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(<ThemeProvider>{surface}</ThemeProvider>);
}

describe.each(SCHEMES)('the disclosure, in %s', (scheme) => {
  it('is inline and left aligned, at the system’s target floor', async () => {
    await draw(<DisclosureButton expanded={false} label={WHY} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByRole('button', { name: WHY }))).toMatchObject({
      alignSelf: 'flex-start',
      minHeight: tokens.touch.min,
    });
  });

  it('carries the meaningful rule in the quiet label colour, not a text underline', async () => {
    // Shape, mark and ownership are the three things that tell it apart from
    // the quiet control, and the mark is this one: a 2dp rule says the thing
    // under it is an explanation, where an underline would say it is an exit.
    await draw(<DisclosureButton expanded={false} label={WHY} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByText(WHY))).toMatchObject({
      borderBottomColor: color('action.quietLabel', scheme),
      borderBottomWidth: tokens.border.meaningful,
      color: color('action.quietLabel', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
    });
    expect(styleOf(screen.getByText(WHY))['textDecorationLine']).toBeUndefined();
  });

  it('draws the weight the card draws, which is on no step of the scale', async () => {
    // `.btn-disclose` in `component-controls.html` is 15px at weight 600 on a
    // 22px line with no tracking. The size and the leading are `bodyMedium`'s
    // and are read off it here, as the control reads them. The weight is the
    // one value on this control that no step states: `bodyMedium` is 400, and
    // `titleSmall` is 600 but on a 21px line at -0.1 tracking, so the
    // disclosure matches neither step and is held to the card instead.
    await draw(<DisclosureButton expanded={false} label={WHY} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByText(WHY))).toMatchObject({
      fontSize: tokens.type.scale.bodyMedium.size,
      fontWeight: '600',
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
    });
    expect(styleOf(screen.getByText(WHY))['fontWeight']).not.toBe(
      tokens.type.scale.bodyMedium.weight,
    );
  });

  it('tells a screen reader whether the reason is showing', async () => {
    await draw(<DisclosureButton expanded label={WHY} onPress={() => undefined} />, scheme);

    expect(screen.getByRole('button', { name: WHY }).props['accessibilityState']).toMatchObject({
      expanded: true,
    });
  });

  it('runs its handler, because the label is the only thing that says the state', async () => {
    const pressed = vi.fn();
    await draw(<DisclosureButton expanded={false} label={WHY} onPress={pressed} />, scheme);

    await userEvent.press(screen.getByRole('button', { name: WHY }));

    expect(pressed).toHaveBeenCalledTimes(1);
  });
});

describe.each(SCHEMES)('what the disclosure opens, in %s', (scheme) => {
  it('is a rule down the left at the same weight the label carries', async () => {
    await draw(<DisclosedRegion text={REASON} />, scheme);

    expect(styleOf(drawn(screen.getByText(REASON).parent, 'disclosed region'))).toMatchObject({
      borderLeftColor: color('border.hairline', scheme),
      borderLeftWidth: tokens.border.meaningful,
      marginTop: tokens.space['2xs'],
      paddingLeft: tokens.space.sm,
    });
  });

  it('is secondary text, so it never outranks the instruction it explains', async () => {
    await draw(<DisclosedRegion text={REASON} />, scheme);

    expect(styleOf(screen.getByText(REASON))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
    });
  });
});

describe.each(SCHEMES)('the outline control, in %s', (scheme) => {
  it('is a full width boundary at the control height', async () => {
    await draw(<OutlineButton label={ADD_A_NOTE} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByRole('button', { name: ADD_A_NOTE }))).toMatchObject({
      alignSelf: 'stretch',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      minHeight: tokens.touch.control,
    });
  });

  it('carries no fill, which is half of what tells it apart from the choice control', async () => {
    // The boundary used to be the difference: the outline drew a 1.5dp line
    // where the choice drew 2. Version 3.0.0 of the design system put both on
    // the meaningful weight, so the fill and the type step are the whole of it
    // now. A choice sits on the raised surface and an outline sits on the
    // canvas, which is what keeps the two from reading as the same offer. The
    // type step is the other half, and the test below holds it.
    await draw(<OutlineButton label={ADD_A_NOTE} onPress={() => undefined} />, scheme);

    const control = styleOf(screen.getByRole('button', { name: ADD_A_NOTE }));

    expect(control['borderWidth']).toBe(tokens.border.meaningful);
    expect(control['backgroundColor']).toBeUndefined();
  });

  it('steps down the ink ramp when it is pressed rather than fading', async () => {
    await draw(<OutlineButton label={ADD_A_NOTE} onPress={() => undefined} />, scheme);
    const control = (): ReturnType<typeof screen.getByRole> =>
      screen.getByRole('button', { name: ADD_A_NOTE });

    await holdDown(control());

    expect(styleOf(control())['backgroundColor']).toBe(color('bg.sunken', scheme));
  });

  it('sets its label at the step the scale names for a secondary control label', async () => {
    await draw(<OutlineButton label={ADD_A_NOTE} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByText(ADD_A_NOTE))).toMatchObject({
      color: color('action.secondaryLabel', scheme),
      fontSize: tokens.type.scale.titleSmall.size,
      fontWeight: tokens.type.scale.titleSmall.weight,
    });
  });

  it('is a step under the choice control, which is the other half of the difference', async () => {
    // The controls card is explicit that dropping either the fill or the type
    // step makes the two the same control, so the step is held here against the
    // choice label's own rather than against a number.
    await draw(<OutlineButton label={ADD_A_NOTE} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByText(ADD_A_NOTE))['fontSize']).toBeLessThan(
      tokens.type.scale.titleMedium.size,
    );
  });
});

describe.each(SCHEMES)('the counted line where it leads nowhere, in %s', (scheme) => {
  it('is not a target, which is what every screen drawing it today draws', async () => {
    await draw(<CountedLine label={COUNT} />, scheme);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('draws exactly what it drew before the destination was optional', async () => {
    // The whole discipline of this change: a caller that passes no destination
    // sees the hairline under the box and the muted count, unchanged.
    await draw(<CountedLine label={COUNT} />, scheme);

    expect(styleOf(drawn(screen.getByText(COUNT).parent, 'counted line'))).toMatchObject({
      alignSelf: 'center',
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
    });
    expect(styleOf(screen.getByText(COUNT))).toMatchObject({
      color: color('text.muted', scheme),
      fontSize: tokens.type.scale.counted.size,
    });
  });
});

describe.each(SCHEMES)('the counted line where it leads somewhere, in %s', (scheme) => {
  it('becomes a target at the system’s floor, centred across the width', async () => {
    await draw(<CountedLine label={COUNT} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByRole('button', { name: new RegExp(COUNT, 'u') }))).toMatchObject({
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    });
  });

  it('moves the rule under the linked words and takes the quiet label colour', async () => {
    await draw(<CountedLine label={COUNT} onPress={() => undefined} />, scheme);
    const label = styleOf(screen.getByText(COUNT));

    expect(label).toMatchObject({
      borderBottomColor: color('border.strong', scheme),
      color: color('action.quietLabel', scheme),
      fontSize: tokens.type.scale.counted.size,
    });
    // The meaningful weight, which is what `.seasonlink u` draws. It was finer
    // than that while the card drew 1.5 and the scale had nothing there.
    expect(label['borderBottomWidth']).toBe(tokens.border.meaningful);
  });

  it('carries the arrow at the icon scale’s floor, beside the smaller words', async () => {
    // `.seasonlink svg` is 20 by 20 in every card that states this control and
    // in the prototype's own stylesheet, and the iconography card makes 20 the
    // floor for a mark on a line of words rather than a size to be judged
    // against the type step beside it. This drew 12 until 16 August 2026, which
    // was one of the five figures that card names as the drift it retired. Held
    // against the token rather than against 20 so the two cannot part.
    await draw(<CountedLine label={COUNT} onPress={() => undefined} />, scheme);
    const arrow = drawn(
      screen.getByRole('button', { name: new RegExp(COUNT, 'u') }).children[1],
      'counted line arrow',
    );

    expect(arrow.props['width']).toBe(tokens.icon.size.sm);
    expect(arrow.props['height']).toBe(tokens.icon.size.sm);
    // The words it follows are the smaller half of the pair, which is the whole
    // case the floor exists for: the mark holds and the row makes room.
    expect(tokens.type.scale.counted.size).toBeLessThan(tokens.icon.size.sm);
  });

  it('comes up to the primary ink when it is pressed', async () => {
    await draw(<CountedLine label={COUNT} onPress={() => undefined} />, scheme);

    await holdDown(screen.getByRole('button', { name: new RegExp(COUNT, 'u') }));

    expect(styleOf(screen.getByText(COUNT))).toMatchObject({
      borderBottomColor: color('text.primary', scheme),
      color: color('text.primary', scheme),
    });
  });

  it('runs its handler', async () => {
    const pressed = vi.fn();
    await draw(<CountedLine label={COUNT} onPress={pressed} />, scheme);

    await userEvent.press(screen.getByRole('button', { name: new RegExp(COUNT, 'u') }));

    expect(pressed).toHaveBeenCalledTimes(1);
  });
});

describe('the quiet control, which is the way out', () => {
  it('runs its handler', async () => {
    const pressed = vi.fn();
    await draw(<QuietButton label={SIGN_OUT} onPress={pressed} />, 'light');

    await userEvent.press(screen.getByRole('button', { name: SIGN_OUT }));

    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('shuts when it is told to, and says so to a screen reader', async () => {
    // `ControlProps` has declared `disabled` since the kit existed and this
    // control ignored it, so a way out that was already being taken could be
    // taken again. There is no greyed style to go with it, deliberately: the
    // card gives the primary one and gives the quiet control none, because
    // greying out a way out says the way is shut rather than that it is in hand.
    const pressed = vi.fn();
    await draw(<QuietButton disabled label={SIGN_OUT} onPress={pressed} />, 'light');

    const control = screen.getByRole('button', { name: SIGN_OUT });
    await userEvent.press(control);

    expect(pressed).not.toHaveBeenCalled();
    expect(control.props['accessibilityState']).toMatchObject({ disabled: true });
  });
});
