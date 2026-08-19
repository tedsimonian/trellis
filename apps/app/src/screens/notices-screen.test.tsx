import { render, screen, userEvent } from '@testing-library/react-native';
import { type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import {
  FONTS_MARKS_AND_DATA,
  HIDE_THE_TERMS,
  NOTICES_LEAD,
  NOTICES_TITLE,
  OPEN_SOURCE_CODE,
  READ_THE_TERMS,
} from '../notices/copy';
import { ThemeProvider } from '../theme';
import { BACK_TO_YOU } from '../you/copy';
import { NoticesScreen } from './notices-screen';

/**
 * The one thing about this screen no pure module can answer: whether it draws
 * at all.
 *
 * `notices/notices.test.ts` covers everything the screen states, because the
 * whole of that is decided before anything is drawn. What it cannot cover is
 * that five hundred notices carrying a quarter of a megabyte of licence text
 * between them go through a real `SectionList` and arrive on a screen. This is
 * a release gate rather than a feature: a notices screen that throws on mount
 * would leave an installed build carrying two fonts, a mark and a weather
 * service with nothing stating their terms, which is the exact hole
 * `docs/licensing.md` names.
 *
 * A virtualised list draws a window rather than the whole document, so nothing
 * here reaches for a package deep in the second group. The first group and the
 * frame around it are what is asserted.
 */

/** A line out of the Open Font Licence, which is only on screen once its terms are open. */
const OPEN_FONT_LICENCE_LINE = 'PERMISSION & CONDITIONS';

/** The palette the screen is drawn in. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, stated rather than resolved, so no light sensor and no device
 * storage is reached for. `theme.test.tsx` is where the theme itself is proved.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Draws the screen in one palette. */
async function draw(scheme: ColorScheme, onBack: () => void = () => undefined): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <NoticesScreen onBack={onBack} />
    </ThemeProvider>,
  );
}

describe.each(['light', 'dark'] as const)('the notices screen, in %s', (scheme) => {
  it('draws its own title, its lead and both groups', async () => {
    await draw(scheme);

    expect(screen.getByText(NOTICES_TITLE)).toBeTruthy();
    expect(screen.getByText(NOTICES_LEAD)).toBeTruthy();
    expect(screen.getByText(FONTS_MARKS_AND_DATA)).toBeTruthy();
    expect(screen.getByText(OPEN_SOURCE_CODE)).toBeTruthy();
  });

  it('states the four things the app carries that no dependency tree names', async () => {
    await draw(scheme);

    expect(screen.getByText('Source Serif 4 Semibold')).toBeTruthy();
    expect(screen.getByText('Google Sans Medium')).toBeTruthy();
    expect(screen.getByText("Google's mark")).toBeTruthy();
    expect(screen.getByText('Open-Meteo')).toBeTruthy();
  });

  it('carries the copyright the Open Font Licence asks to travel with each face', async () => {
    await draw(scheme);

    // Read out of the font's own name table rather than typed, which is the
    // whole reason it is right. `tools/notices/src/font.ts` is the reader.
    expect(
      screen.getByText(
        'Copyright 2025 The Google Sans Project Authors (github.com/googlefonts/googlesans)',
      ),
    ).toBeTruthy();
  });
});

describe('the way back', () => {
  it('is what leaves the screen', async () => {
    const back = vi.fn();
    await draw('light', back);

    await userEvent.press(screen.getByLabelText(BACK_TO_YOU));

    expect(back).toHaveBeenCalledTimes(1);
  });
});

describe('the terms themselves', () => {
  it('are shut to begin with, so the list is a list rather than five hundred licences', async () => {
    await draw('light');

    expect(screen.queryByText(OPEN_FONT_LICENCE_LINE)).toBeNull();
    expect(screen.getAllByText(READ_THE_TERMS).length).toBeGreaterThan(0);
  });

  it('open in place on the notice they belong to, and shut again', async () => {
    await draw('light');

    const [first] = screen.getAllByText(READ_THE_TERMS);
    if (first === undefined) throw new Error('No notice offered its terms.');

    await userEvent.press(first);
    expect(screen.getByText(new RegExp(OPEN_FONT_LICENCE_LINE, 'u'))).toBeTruthy();

    await userEvent.press(screen.getByText(HIDE_THE_TERMS));
    expect(screen.queryByText(new RegExp(OPEN_FONT_LICENCE_LINE, 'u'))).toBeNull();
  });
});
