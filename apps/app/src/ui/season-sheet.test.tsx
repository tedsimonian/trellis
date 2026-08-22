import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ARRIVING_CURVE,
  LEAVING_CURVE,
  animationAt,
  curveOf,
  finishAnimation,
  holdEveryAnimation,
  type HeldAnimation,
} from '../motion.test-helper';
import { CLOSE_THE_SEASON } from '../season/copy';
import type { SeasonSheet } from '../season/sheet';
import { ThemeProvider } from '../theme';
import { drawn } from './drawn.test-helper';
import { SEASON_SHEET_ID, SeasonSheetView } from './season-sheet';

/**
 * The season sheet, as a mounted surface.
 *
 * Everything the sheet decides is a pure module and is tested as one in
 * `season/sheet.test.ts`. What is here is the part no pure module can express:
 * that the surface has exactly one way off it, that the way off it is the
 * scrim, and that both directions of the motion run at the duration and on the
 * curves the design system states.
 *
 * **No close control is a design decision, so it is a test.** The system says a
 * button on the sheet would compete with the answers on it, and a helpful
 * addition later would be a silent reversal of that. Counting the controls is
 * what makes the reversal fail.
 */

/** The palette the sheet is drawn in. Nothing here depends on which. */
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

/** How tall the sheet measures, which is how far it has to travel. */
const SHEET_HEIGHT = 400;

/** A season with one month and one job on it. Nothing here reads the rows. */
const SHEET: SeasonSheet = {
  title: 'Your first season',
  meta: 'Zone 5a · week 17 of 26 · one thing left',
  groups: [
    {
      heading: 'August',
      count: 1,
      now: true,
      rows: [
        {
          id: 'water.outdoor|planting-basil',
          sentence: 'Water the basil',
          place: 'Back beds',
          when: 'Today',
          status: 'cold',
          today: true,
          dim: false,
        },
      ],
    },
  ],
};

/** What the surface offers a finger, which is what the count below is about. */
function controls(): readonly ReturnType<typeof screen.getByRole>[] {
  return screen.queryAllByRole('button');
}

/** Presses the scrim, which is the only control the sheet has. */
async function pressTheScrim(): Promise<void> {
  const scrim = drawn(controls()[0], 'scrim');
  await act(async () => {
    await fireEvent.press(scrim);
  });
}

/** Draws the sheet, and measures it the way a layout pass would. */
async function drawTheSheet(onDismiss: () => void): Promise<readonly HeldAnimation[]> {
  const held = holdEveryAnimation();
  await render(
    <ThemeProvider>
      <SeasonSheetView onDismiss={onDismiss} sheet={SHEET} />
    </ThemeProvider>,
  );
  await act(async () => {
    await fireEvent(screen.getByTestId(SEASON_SHEET_ID), 'layout', {
      nativeEvent: { layout: { height: SHEET_HEIGHT, width: 0, x: 0, y: 0 } },
    });
  });
  return held;
}

describe('the season sheet', () => {
  it('arrives at the duration the system states for a sheet, on the arriving curve', async () => {
    const held = await drawTheSheet(() => undefined);

    expect(animationAt(held, 0).config.duration).toBe(tokens.motion.duration.sheet);
    expect(curveOf(animationAt(held, 0).config.easing)).toEqual(ARRIVING_CURVE);
  });

  it('offers one control, and it is the scrim rather than a way to close', async () => {
    await drawTheSheet(() => undefined);

    expect(controls()).toHaveLength(1);
  });

  it('names the scrim by what pressing it does, because it is the only way off', async () => {
    await drawTheSheet(() => undefined);

    // Named rather than counted: a screen reader reads the name and the sheet
    // carries no close control, so an unnamed scrim leaves nothing to press.
    expect(screen.getByRole('button', { name: CLOSE_THE_SEASON })).toBeTruthy();
  });

  it('leaves on the leaving curve when the scrim is pressed', async () => {
    const held = await drawTheSheet(() => undefined);

    await pressTheScrim();

    expect(curveOf(animationAt(held, 1).config.easing)).toEqual(LEAVING_CURVE);
    expect(animationAt(held, 1).config.duration).toBe(tokens.motion.duration.sheet);
  });

  it('gives the day back only once it has finished leaving', async () => {
    const dismissed = vi.fn();
    const held = await drawTheSheet(dismissed);

    await pressTheScrim();
    expect(dismissed).not.toHaveBeenCalled();

    await finishAnimation(held, 1);
    expect(dismissed).toHaveBeenCalledOnce();
  });
});
