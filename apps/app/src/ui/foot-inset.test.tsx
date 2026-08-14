import { render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { Text } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import type { SeasonSheet } from '../season/sheet';
import { ThemeProvider } from '../theme';
import { drawn, flatten } from './drawn.test-helper';
import { PUSHED_SCREEN_BODY_ID, PushedScreen } from './pushed-screen';
import { SEASON_SHEET_BODY_ID, SHEET_BODY_BOTTOM, SeasonSheetView } from './season-sheet';
import { SHEET_SURFACE_ID, SheetSurface } from './sheet';

/**
 * Every surface that reaches the bottom of the glass reserves what the phone
 * reserved.
 *
 * The captain hit this on a real phone on 14 August 2026: "The full season
 * calendar if it has nothing in it, is hard to read as it is below the app line
 * on the bottom." The app targets Android 16, where edge-to-edge cannot be
 * opted out of, so the system draws its navigation over the app, and the shell
 * in `app.tsx` protects the top edge only. The tab bar was paying that strip for
 * the four tabs and nothing was paying it for anything drawn over them.
 *
 * **A pure module cannot hold this.** The rule is one number added to a style a
 * component owns, and the whole of the defect was a component not adding it,
 * which is the same shape as the have-or-need mark on 2026-08-10: the table was
 * right and the card ignored it. So the claim is read off the rendered tree.
 *
 * It is drawn at both of the insets a real Android phone gives, because the
 * captain's own handset gives one of them and the design system draws the
 * other. A surface that hardcodes the design system's figure passes at one and
 * fails at the other, which is exactly the failure being guarded.
 *
 * What it cannot prove is that a surface written tomorrow remembers. The three
 * frames below are the shared ones, so a new sheet and a new pushed screen are
 * covered by construction; a screen that builds its own frame is not, and
 * `useFootPadding` is the one thing it has to reach for.
 */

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
 * say what the device reserved.
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => device.insets,
}));

/** The palette. Nothing here depends on which one is drawn. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, stated rather than resolved, so no sensor and no storage is read. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * What the captain's own phone reserves, in dp.
 *
 * Three-button navigation on a Galaxy Z Fold 6, measured from the handset on 14
 * August 2026: `dumpsys window` puts the bar 126px tall at a density scale of
 * 2.625.
 */
const THREE_BUTTON_INSET = 48;

/**
 * What the same phone reserves in gesture navigation, in dp.
 *
 * The mode the design system draws: `ds-shared.css` gives `.homebar` 24px.
 */
const GESTURE_INSET = 24;

/** Both navigation modes, because a fixed figure is right on at most one. */
const NAVIGATION_MODES = [
  { name: 'gesture navigation', inset: GESTURE_INSET },
  { name: 'three-button navigation', inset: THREE_BUTTON_INSET },
] as const;

/** A season with nothing in it, which is the state the captain reported. */
const EMPTY_SEASON: SeasonSheet = {
  title: 'Your first season',
  meta: 'Zone 5a · week 17 of 26',
  groups: [],
};

/**
 * Draws a surface with the phone reserving a given strip, and reads the gap it
 * left under itself.
 *
 * @param surface - The surface, ready to draw.
 * @param testId - How the block that carries the gap is found.
 * @param bottom - What the phone reserved, in dp.
 * @returns The padding the block came out with.
 * @throws {Error} When the block drew no bottom padding at all.
 */
async function paddingUnder(
  surface: React.JSX.Element,
  testId: string,
  bottom: number,
): Promise<number> {
  device.insets = { top: 0, left: 0, right: 0, bottom };
  await render(<ThemeProvider>{surface}</ThemeProvider>);
  const block = drawn(screen.getByTestId(testId), testId);
  const content: unknown = block.props['contentContainerStyle'];
  const padding = flatten(content ?? block.props['style'])['paddingBottom'];
  if (typeof padding !== 'number') {
    throw new Error(`The ${testId} drew no bottom padding at all.`);
  }
  return padding;
}

describe.each(NAVIGATION_MODES)('under $name', ({ inset }) => {
  it('an empty season sheet keeps its own gap clear of the navigation', async () => {
    const padding = await paddingUnder(
      <SeasonSheetView onDismiss={() => undefined} sheet={EMPTY_SEASON} />,
      SEASON_SHEET_BODY_ID,
      inset,
    );

    expect(padding).toBe(SHEET_BODY_BOTTOM + inset);
  });

  it('a bottom sheet keeps its own gap clear of it', async () => {
    const padding = await paddingUnder(
      <SheetSurface onDismiss={() => undefined}>
        <Text>Which day did you water it?</Text>
      </SheetSurface>,
      SHEET_SURFACE_ID,
      inset,
    );

    expect(padding).toBe(tokens.space.md + inset);
  });

  it('a screen pushed over a tab keeps its own gap clear of it', async () => {
    const padding = await paddingUnder(
      <PushedScreen backLabel="Back" onBack={() => undefined} title="Add a space">
        <Text>One space is what your plan holds</Text>
      </PushedScreen>,
      PUSHED_SCREEN_BODY_ID,
      inset,
    );

    expect(padding).toBe(tokens.space.lg + inset);
  });
});
