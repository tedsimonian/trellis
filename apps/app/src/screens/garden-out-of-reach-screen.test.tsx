import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TRY_YOUR_GARDEN_AGAIN } from '../garden/copy';
import {
  GARDEN_READ_CASES,
  retryIsOffered,
  statementForReadFailure,
  type GardenReadCase,
} from '../garden/read-failure';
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
 *
 * **The second claim is that the case with no control really draws none.** That
 * is the half of 2 September 2026 that a table cannot prove: `read-failure.ts`
 * can say the retry is not offered and the screen can go on drawing it anyway,
 * which is exactly the shape of the defect one screen over on 2026-08-10 where
 * the have-or-need mark's table was right and the component ignored it. So the
 * count is read off the rendered tree for every one of the three.
 *
 * Each case is a test of its own rather than a loop inside one, because
 * `screen` is one shared handle here: unmounting by hand mid-test leaves it
 * pointing at a tree nothing renders into again, and every test after it then
 * reads an empty screen and passes whatever it was asserting about an absence.
 * A test per case is what the runner's own cleanup is for.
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

/** Draws the screen for one case, with a note of whether the read was asked for again. */
async function drawTheScreen(
  failure: GardenReadCase,
  onRetry: () => void = () => undefined,
): Promise<void> {
  await render(
    <ThemeProvider>
      <GardenOutOfReachScreen failure={failure} onRetry={onRetry} />
    </ThemeProvider>,
  );
}

describe('the garden out of reach screen', () => {
  for (const failure of GARDEN_READ_CASES) {
    const statement = statementForReadFailure(failure);

    it(`says what happened and what is still true where the read ${failure}`, async () => {
      await drawTheScreen(failure);

      expect(screen.getByTestId(GARDEN_OUT_OF_REACH_ID)).toBeTruthy();
      expect(screen.getByText(statement.heading)).toBeTruthy();
      expect(screen.getByText(statement.sentence)).toBeTruthy();
    });

    it(`draws exactly the control the ${failure} case says it should`, async () => {
      // Read off the same judgement the screen reads, so the two cannot come
      // apart: a table that is right about a control the component draws anyway
      // is the defect this asserts against rather than an improvement on it.
      await drawTheScreen(failure);

      expect(controls()).toHaveLength(retryIsOffered(failure) ? 1 : 0);
    });

    it(`never offers a way to set a garden up where the read ${failure}`, async () => {
      // The claim the whole screen exists for, said about each case in turn:
      // there is at most one control, and where there is one it asks for the
      // read again rather than for a second garden.
      await drawTheScreen(failure);

      expect(controls().length).toBeLessThanOrEqual(1);
      if (controls().length === 1) expect(screen.getByText(TRY_YOUR_GARDEN_AGAIN)).toBeTruthy();
    });
  }

  it('offers one control on a read the gardener can outlast, and it is the retry', async () => {
    await drawTheScreen('unreachable');

    expect(controls()).toHaveLength(1);
    expect(screen.getByText(TRY_YOUR_GARDEN_AGAIN)).toBeTruthy();
  });

  it('offers nothing at all on a read that is our fault', async () => {
    // The half of the defect a gardener could not get past. The control was
    // there, it re-ran the same read against the same refusal, and no number of
    // presses would ever have cleared it.
    await drawTheScreen('disagrees');

    expect(controls()).toHaveLength(0);
    expect(screen.queryByText(TRY_YOUR_GARDEN_AGAIN)).toBeNull();
  });

  it('asks for the read again when that control is pressed', async () => {
    const asked = vi.fn();
    await drawTheScreen('unreachable', asked);

    await act(async () => {
      await fireEvent.press(screen.getByText(TRY_YOUR_GARDEN_AGAIN));
    });

    expect(asked).toHaveBeenCalledTimes(1);
  });
});
