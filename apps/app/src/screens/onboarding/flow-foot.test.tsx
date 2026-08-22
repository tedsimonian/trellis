import { render, screen } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import {
  COULD_NOT_FINISH,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_YOUR_GARDEN,
  plantLabel,
} from '../../onboarding/copy';
import type { Phase } from '../../onboarding/use-onboarding';
import { ThemeProvider } from '../../theme';
import { drawn, styleOf } from '../../ui/drawn.test-helper';
import { FlowFoot } from './flow-foot';

/**
 * The control that ends onboarding, read off the rendered tree.
 *
 * `ending.test.ts` proves the decision and this proves the drawing, because the
 * defect the captain reported on 14 August 2026 was entirely on this side of the
 * line: the flow had been setting a failed phase for weeks and no screen read
 * it, so the whole visible consequence of a failure was a button that did
 * nothing. A table that is right and a component that ignores it is the same
 * shape as the have-or-need mark on 2026-08-10, and it is the shape a pure test
 * cannot catch.
 *
 * Two claims, and both are the design system's own: a control mid-act draws its
 * working state and is never greyed out, and a failure the app has to say sits
 * above the control that failed rather than under it.
 */

/** The palette. Nothing here depends on which one is drawn. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, stated rather than resolved, so no sensor and no storage is read. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** One crop ticked, which is all the control's label counts. */
const PICKS = 1;

/**
 * Draws the foot in one phase.
 *
 * The state is stated rather than driven, for the reason `crops.test.tsx`
 * states: what is under test is what one state draws, and building a whole flow
 * would drag the device location, the geocoder and the archive into a file that
 * presses none of them.
 *
 * @param phase - Where the flow stands.
 */
async function foot(phase: Phase): Promise<void> {
  await render(
    <ThemeProvider>
      <FlowFoot onFinish={() => undefined} state={{ kind: 'first-garden', picks: PICKS, phase }} />
    </ThemeProvider>,
  );
}

describe('while the garden is being planted', () => {
  it('says so on the control, and announces it', async () => {
    await foot({ kind: 'working' });

    const control = drawn(screen.getByRole('button'), 'ending control');
    expect(screen.getByText(PLANTING_YOUR_GARDEN)).toBeTruthy();
    expect(control.props['accessibilityState']).toMatchObject({ busy: true });
  });

  it('steps along its own ink ramp rather than taking the shut fill', async () => {
    await foot({ kind: 'working' });
    const fill = styleOf(drawn(screen.getByRole('button'), 'ending control'))['backgroundColor'];

    // `component-sign-out.html`'s own rule: an ink fill mid-act steps one place
    // along its ramp. What it must never take is `bg.sunken` under
    // `text.disabled`, which is what a shut control draws and what this control
    // drew until 2026-08-12, at a measured 1.59:1.
    expect(fill).toBe(color('action.primaryFillPressed', palette.scheme));
    expect(fill).not.toBe(color('bg.sunken', palette.scheme));
  });
});

describe('when the garden could not be planted', () => {
  it('says what did not happen and why, above the control that failed', async () => {
    await foot({ kind: 'failed', message: COULD_NOT_FINISH });

    expect(screen.getByText(COULD_NOT_PLANT_YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(COULD_NOT_FINISH)).toBeTruthy();
  });

  it('leaves the control pressable, because it is the retry the card offers', async () => {
    await foot({ kind: 'failed', message: COULD_NOT_FINISH });

    const control = drawn(screen.getByRole('button'), 'ending control');
    expect(screen.getByText(plantLabel(PICKS))).toBeTruthy();
    expect(control.props['accessibilityState']).toMatchObject({ busy: false, disabled: false });
  });
});

describe('while nothing has gone wrong', () => {
  it('draws no card at all', async () => {
    await foot({ kind: 'asking' });

    expect(screen.queryByText(COULD_NOT_PLANT_YOUR_GARDEN)).toBeNull();
  });
});
