import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  COULD_NOT_REACH_YOUR_GARDEN,
  TRY_YOUR_GARDEN_AGAIN,
  YOUR_GARDEN_IS_SAFE,
} from '../garden/copy';
import { ThemeProvider } from '../theme';
import { GARDEN_OUT_OF_REACH_ID, GardenOutOfReachScreen } from './garden-out-of-reach-screen';

/**
 * The surface a phone draws when it cannot reach the garden the gardener has,
 * as a mounted screen.
 *
 * Everything the read itself decides is a pure module and is tested as one in
 * `garden/restore.ts` and `garden/comes-back-after-a-reinstall.test.ts`. What is
 * here is the part no pure module can express, and it is one claim: **this
 * screen stands where setting up would, and must never offer it.**
 *
 * A helpful addition later would be a silent reversal of that, and the cost of
 * the reversal is the worst failure this slice has: a gardener with a season of
 * work invited to build a second garden beside it because their phone was on a
 * train. Counting the controls is what makes the reversal fail.
 */

/** The palette the screen is drawn in. Nothing here depends on which. */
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

afterEach(() => {
  vi.restoreAllMocks();
});

/** What the surface offers a finger, which is what the count below is about. */
function controls(): readonly ReturnType<typeof screen.getByRole>[] {
  return screen.queryAllByRole('button');
}

/** Draws the screen, with a note of whether the read was asked for again. */
async function drawTheScreen(onRetry: () => void): Promise<void> {
  await render(
    <ThemeProvider>
      <GardenOutOfReachScreen onRetry={onRetry} />
    </ThemeProvider>,
  );
}

describe('the garden out of reach screen', () => {
  it('says what happened and what is still true', async () => {
    await drawTheScreen(() => undefined);

    expect(screen.getByTestId(GARDEN_OUT_OF_REACH_ID)).toBeTruthy();
    expect(screen.getByText(COULD_NOT_REACH_YOUR_GARDEN)).toBeTruthy();
    expect(screen.getByText(YOUR_GARDEN_IS_SAFE)).toBeTruthy();
  });

  it('offers one control, and it is the retry rather than a way to set a garden up', async () => {
    await drawTheScreen(() => undefined);

    expect(controls()).toHaveLength(1);
    expect(screen.getByText(TRY_YOUR_GARDEN_AGAIN)).toBeTruthy();
  });

  it('asks for the read again when that control is pressed', async () => {
    const asked = vi.fn();
    await drawTheScreen(asked);

    await act(async () => {
      await fireEvent.press(screen.getByText(TRY_YOUR_GARDEN_AGAIN));
    });

    expect(asked).toHaveBeenCalledTimes(1);
  });
});
