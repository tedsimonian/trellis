import { render } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  animationAt,
  ARRIVING_CURVE,
  curveOf,
  holdEveryAnimation,
  LEAVING_CURVE,
} from '../motion.test-helper';
import { ThemeProvider } from '../theme';
import { DiarySkeleton } from './skeleton';

/**
 * The one animation the product had before the theme switch was wired up.
 *
 * Drift D17 of the conformance audit: the pulse ran on `Easing.inOut(Easing.ease)`
 * while the design system carried two curves of its own and neither was
 * referenced anywhere in the app. What that curve looked like was never the
 * point; a curve nothing owns is.
 *
 * The pulse loops forever, so every animation here is held rather than run. See
 * `motion.test-helper` for what that is and why the runner leaves no choice.
 */

/** The palette the skeleton is drawn in. It has no bearing on the pulse. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, stated rather than resolved, so no sensor and no device storage is
 * reached for. `theme.test.tsx` is where the theme itself is proved.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The two directions one turn of the pulse takes: brighter, then back. */
const PULSE_DIRECTIONS = 2;

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Draws the diary's standing-in rows.
 *
 * @returns Every animation the skeleton built, in order.
 */
async function drawTheSkeleton(): Promise<ReturnType<typeof holdEveryAnimation>> {
  const held = holdEveryAnimation();
  await render(
    <ThemeProvider>
      <DiarySkeleton />
    </ThemeProvider>,
  );
  return held;
}

describe('the diary skeleton', () => {
  it('pulses out and back, at the slowest duration the system has', async () => {
    const held = await drawTheSkeleton();

    expect(held).toHaveLength(PULSE_DIRECTIONS);
    expect(animationAt(held, 0).config.duration).toBe(tokens.motion.duration.settle);
    expect(animationAt(held, 1).config.duration).toBe(tokens.motion.duration.settle);
  });

  it('brightens on the arriving curve and dims on the leaving one', async () => {
    const held = await drawTheSkeleton();

    expect(curveOf(animationAt(held, 0).config.easing)).toEqual(ARRIVING_CURVE);
    expect(curveOf(animationAt(held, 1).config.easing)).toEqual(LEAVING_CURVE);
  });

  it('takes both curves from the system rather than one curve twice', async () => {
    const held = await drawTheSkeleton();

    expect(curveOf(animationAt(held, 0).config.easing)).not.toEqual(
      curveOf(animationAt(held, 1).config.easing),
    );
  });
});
