import { act, render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { AccessibilityInfo, StyleSheet, Text, type ViewStyle } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  animationAt,
  ARRIVING_CURVE,
  curveOf,
  finishAnimation,
  holdEveryAnimation,
  LEAVING_CURVE,
} from './motion.test-helper';
import { THEME_CROSS_FADE_ID, ThemeProvider, useScheme } from './theme';

/**
 * The theme switch, which used to be instant.
 *
 * Drift D3 of the conformance audit: the design system asks for "a 200 ms cross
 * fade, matching `motion.duration.transition`, collapsing to 1 ms under
 * reduce-motion", `theme.switchDuration` carried the number, and nothing in the
 * app referenced either. None of that is visible from a pure module. What was
 * wrong was that a palette reached the screen in one frame, so the test for it
 * has to mount a tree and watch a palette arrive.
 *
 * **The fade is driven by hand rather than by the clock.** Under this runner
 * `Animated` is a mock and every animation finishes the instant it is started,
 * so waiting proves nothing about a duration. Holding each half and releasing it
 * proves more anyway: it pins down which frame the palette swaps on, which is the
 * whole point of a cross fade and the one thing a wall-clock test would leave to
 * chance. What the halves were asked for is read off the same configuration the
 * device would have been given.
 *
 * Every duration and every curve here is read from the token document rather
 * than typed out. A test that restates 200 goes on passing on the day somebody
 * moves the token and the app stops following it, which is drift D3 over again.
 */

/**
 * The palette the theme resolves to, swapped per test.
 *
 * Hoisted because `vi.mock` is, and mutable because a theme switch is exactly
 * "the same tree, drawn again, with a different answer from this hook".
 */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, stated rather than resolved.
 *
 * `use-theme` is the platform half: device storage for the gardener's choice and
 * the ambient light sensor for the override, both already proved by
 * `theme-choice.test.ts` and `ambient-scheme.test.ts`. Neither has anything to
 * say about how long a change takes to arrive, which is the whole subject here.
 */
vi.mock('./use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the probe under the provider is drawn as. */
const PALETTE_ID = 'palette';

/** The two halves a cross fade is made of, which is what the switch is divided into. */
const CROSS_FADE_HALVES = 2;

/** How long each half runs. */
const HALF_MS = tokens.theme.switchDuration / CROSS_FADE_HALVES;

/** The cover out of the way, which is where it rests. */
const CLEAR = 0;

/** The cover over everything, which is the midpoint of the fade. */
const COVERED = 1;

afterEach(() => {
  vi.restoreAllMocks();
});

/** One surface under the provider, drawn as nothing but the palette it reads. */
function Probe(): React.JSX.Element {
  return <Text testID={PALETTE_ID}>{useScheme()}</Text>;
}

/** The tree, which is the same one before and after a switch. */
function tree(): React.JSX.Element {
  return (
    <ThemeProvider>
      <Probe />
    </ThemeProvider>
  );
}

/**
 * The palette the app is drawing in, as a surface under the provider reads it.
 *
 * @returns `light` or `dark`.
 */
function drawnPalette(): string {
  return screen
    .getByTestId(PALETTE_ID)
    .children.filter((child): child is string => typeof child === 'string')
    .join('');
}

/**
 * Opens the app in one palette, with the phone's accessibility setting read.
 *
 * @param scheme - The palette the theme resolves to at launch.
 * @returns The rendered tree, so a test can draw it again.
 */
async function openTheApp(scheme: ColorScheme): Promise<Awaited<ReturnType<typeof render>>> {
  palette.scheme = scheme;
  const view = await render(tree());
  // `AccessibilityInfo.isReduceMotionEnabled` answers on a promise, so the first
  // answer lands a microtask after the mount. Every test wants it settled before
  // it changes anything.
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}

/**
 * The gardener changes the theme, or walks out into the sun.
 *
 * @param view - The tree to draw again.
 * @param scheme - The palette the theme now resolves to.
 */
async function changeTo(
  view: Awaited<ReturnType<typeof render>>,
  scheme: ColorScheme,
): Promise<void> {
  palette.scheme = scheme;
  await view.rerender(tree());
}

/** Tells the phone to ask for less movement, before anything is drawn. */
function askForReducedMotion(): void {
  vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
}

/**
 * The style the cover is currently drawn with.
 *
 * `includeHiddenElements` because the cover is hidden from a screen reader, and
 * a query that respected that would never find it. Nothing about it is meant to
 * be reachable; it is meant to be seen.
 *
 * @returns The flattened style, the way React Native resolves a style array.
 */
function coverStyle(): ViewStyle {
  const drawn = screen.getByTestId(THEME_CROSS_FADE_ID, { includeHiddenElements: true });
  return StyleSheet.flatten(drawn.props['style'] as ViewStyle);
}

describe('an app whose palette has not changed', () => {
  it('runs no animation and leaves the cover out of the way', async () => {
    const held = holdEveryAnimation();

    await openTheApp('light');

    expect(drawnPalette()).toBe('light');
    expect(held).toHaveLength(0);
    expect(coverStyle().opacity).toBe(CLEAR);
  });
});

describe('changing the palette', () => {
  it('holds the old one until the first half of the fade has run', async () => {
    holdEveryAnimation();
    const view = await openTheApp('light');

    await changeTo(view, 'dark');

    expect(drawnPalette()).toBe('light');
  });

  it('covers the app before the swap, so no row is seen restyling', async () => {
    const held = holdEveryAnimation();
    const view = await openTheApp('light');

    await changeTo(view, 'dark');

    expect(held).toHaveLength(1);
    expect(animationAt(held, 0).config.toValue).toBe(COVERED);
  });

  it('fades through the canvas of the palette it is moving to', async () => {
    holdEveryAnimation();
    const view = await openTheApp('light');

    await changeTo(view, 'dark');

    expect(coverStyle().backgroundColor).toBe(color('bg.canvas', 'dark'));
  });

  it('swaps the palette under the cover, at the midpoint', async () => {
    const held = holdEveryAnimation();
    const view = await openTheApp('light');
    await changeTo(view, 'dark');

    await finishAnimation(held, 0);

    expect(drawnPalette()).toBe('dark');
    expect(animationAt(held, 1).config.toValue).toBe(CLEAR);
  });

  it('runs two halves and no more', async () => {
    const held = holdEveryAnimation();
    const view = await openTheApp('light');
    await changeTo(view, 'dark');

    await finishAnimation(held, 0);
    await finishAnimation(held, 1);

    expect(drawnPalette()).toBe('dark');
    expect(held).toHaveLength(CROSS_FADE_HALVES);
  });

  it('leaves the cover out of the way again once the whole fade has run', async () => {
    // Nothing is held here, so the runner's own animations settle straight away
    // and what is left is the state the fade ends in.
    const view = await openTheApp('light');

    await changeTo(view, 'dark');

    expect(drawnPalette()).toBe('dark');
    expect(coverStyle().opacity).toBe(CLEAR);
  });

  it('goes back the other way, so the fade is not a one-time trick', async () => {
    const view = await openTheApp('light');
    await changeTo(view, 'dark');

    await changeTo(view, 'light');

    expect(drawnPalette()).toBe('light');
    expect(coverStyle().opacity).toBe(CLEAR);
  });
});

describe('what each half of the fade is given', () => {
  it('runs for the duration the design system states, split in two', async () => {
    const held = holdEveryAnimation();
    const view = await openTheApp('light');
    await changeTo(view, 'dark');
    await finishAnimation(held, 0);

    expect(animationAt(held, 0).config.duration).toBe(HALF_MS);
    expect(animationAt(held, 1).config.duration).toBe(HALF_MS);
    expect(HALF_MS * CROSS_FADE_HALVES).toBe(tokens.theme.switchDuration);
  });

  it('leaves on one of the system curves and arrives on the other', async () => {
    const held = holdEveryAnimation();
    const view = await openTheApp('light');
    await changeTo(view, 'dark');
    await finishAnimation(held, 0);

    expect(curveOf(animationAt(held, 0).config.easing)).toEqual(LEAVING_CURVE);
    expect(curveOf(animationAt(held, 1).config.easing)).toEqual(ARRIVING_CURVE);
  });

  it('is reading two different curves, so neither assertion above passes by luck', () => {
    expect(ARRIVING_CURVE).not.toEqual(LEAVING_CURVE);
  });
});

describe('a phone asking for reduced motion', () => {
  it('collapses both halves to the reduced duration', async () => {
    askForReducedMotion();
    const held = holdEveryAnimation();
    const view = await openTheApp('light');
    await changeTo(view, 'dark');
    await finishAnimation(held, 0);

    expect(animationAt(held, 0).config.duration).toBe(tokens.motion.reducedDuration);
    expect(animationAt(held, 1).config.duration).toBe(tokens.motion.reducedDuration);
  });

  it('still arrives in the new palette, because the fade collapses rather than stopping', async () => {
    askForReducedMotion();
    const held = holdEveryAnimation();
    const view = await openTheApp('light');
    await changeTo(view, 'dark');

    await finishAnimation(held, 0);
    await finishAnimation(held, 1);

    expect(drawnPalette()).toBe('dark');
    expect(coverStyle().opacity).toBe(CLEAR);
  });
});
