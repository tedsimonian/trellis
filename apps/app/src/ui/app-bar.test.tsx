import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { AppBar, BackBar, UpPill } from './app-bar';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';
import { GridIcon } from './icons';

/**
 * The bar over a garden surface, and the pill that marks the step above it.
 *
 * Two claims worth proving, and both are about shape rather than about content.
 * The title has to take the step the system gives a screen title on a narrative
 * surface, in the bundled serif, because a substituted system serif looks close
 * enough on one platform to pass a glance. And the pill has to be an outlined,
 * fully rounded target at the touch floor, because the alternative the app drew
 * before it was a bare row of text that read as a sentence rather than as a way
 * out of the screen.
 *
 * `BackBar` is the third claim, and it is the one two screens now share: the
 * account and the place. Its glyph is a 48dp target pulled half the difference
 * between the target and the glyph towards the edge, so the glyph rather than
 * the target sits on the gutter, and that is a figure a second copy would
 * eventually get wrong.
 */

/** The palette every case below is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved. See `controls.test.tsx`. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because the pill's edge is the weaker of the two marks in the dark one. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the bar says on the surface these cases stand in for. */
const TITLE = 'Allotment';
const META = '14 containers · 3 asking';
const UP_LABEL = 'Index';

/**
 * Draws a bar with the pill at its right, which is the garden index's shape.
 *
 * @param scheme - The palette to draw it in.
 * @param onPress - What the pill does, or null to draw it as a statement.
 */
async function drawBar(scheme: ColorScheme, onPress: (() => void) | null): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <AppBar
        leading={null}
        meta={META}
        title={TITLE}
        titleControl={null}
        trailing={<UpPill glyph={GridIcon} label={UP_LABEL} onPress={onPress} />}
      />
    </ThemeProvider>,
  );
}

/** The pill, whichever of its two shapes it was drawn in. */
function pill(): Drawn {
  return drawn(screen.getByText(UP_LABEL).parent, 'pill around the label');
}

describe('the title in the bar', () => {
  it('takes the step the system gives a screen title, in the bundled serif', async () => {
    await drawBar('light', null);

    // `displayMedium`, the serif at 25, which is what every garden card sets
    // `.appbar .title` in. A space is a place being described rather than a job
    // being handed over.
    expect(styleOf(screen.getByText(TITLE))).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });

  it('states what is in the place under its name', async () => {
    await drawBar('light', null);

    expect(screen.getByText(META)).toBeTruthy();
  });
});

describe('the pill at the end of the bar', () => {
  it.each(SCHEMES)('is a fully rounded outline at the meaningful weight in %s', async (scheme) => {
    await drawBar(scheme, null);

    // Two and not the 1.5 the card is drawn at: the token document states the
    // meaningful width, and a token wins wherever a drawing disagrees with it.
    expect(styleOf(pill())).toMatchObject({
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.meaningful,
    });
  });

  it('is no shorter than the touch floor, so a thumb can reach it', async () => {
    await drawBar('light', () => undefined);

    expect(styleOf(pill())['minHeight']).toBe(tokens.touch.min);
  });

  it('sets its word at the small label step, in upper case', async () => {
    await drawBar('light', null);

    expect(styleOf(screen.getByText(UP_LABEL))).toMatchObject({
      fontSize: tokens.type.scale.labelSmall.size,
      fontWeight: tokens.type.scale.labelSmall.weight,
      letterSpacing: tokens.type.scale.labelSmall.letterSpacing,
      textTransform: 'uppercase',
    });
  });

  it('is a button where it steps up, and nothing to press where it does not', async () => {
    const stepUp = vi.fn();
    await drawBar('light', stepUp);
    await userEvent.press(screen.getByRole('button', { name: UP_LABEL }));
    expect(stepUp).toHaveBeenCalledTimes(1);

    await screen.unmount();
    await drawBar('light', null);
    expect(screen.queryByRole('button', { name: UP_LABEL })).toBeNull();
  });
});

describe('the bar over a screen pushed over a tab', () => {
  /** What the glyph is called for a screen reader, since it carries no word. */
  const BACK = 'Back';

  /** The title that stands beside it. */
  const SCREEN = 'Account';

  /**
   * Draws the bar.
   *
   * @param scheme - The palette to draw it in.
   * @param onBack - The way back.
   */
  async function drawBackBar(scheme: ColorScheme, onBack: () => void): Promise<void> {
    palette.scheme = scheme;
    await render(
      <ThemeProvider>
        <BackBar backLabel={BACK} onBack={onBack} title={SCREEN} />
      </ThemeProvider>,
    );
  }

  it.each(SCHEMES)('sets the screen’s name at the title step, in %s', async (scheme) => {
    await drawBackBar(scheme, () => undefined);

    expect(styleOf(screen.getByText(SCREEN))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
    });
  });

  it('pulls the target so the glyph rather than the target sits on the gutter', async () => {
    await drawBackBar('light', () => undefined);

    const target = styleOf(screen.getByLabelText(BACK));

    expect(target).toMatchObject({ height: tokens.touch.min, width: tokens.touch.min });
    // All four sides, which is the single `margin` `.btn-icon` sets. Pulled on
    // the leading edge alone the glyph still sat on the gutter and 12dp below
    // the bar's own padding, and the bar stood 24dp taller than the card draws
    // it, which is what the captures of 14 August 2026 measured.
    expect(target['margin']).toBe(-(tokens.touch.min - tokens.icon.size.md) / 2);
  });

  it('leads back on a press', async () => {
    const back = vi.fn();
    await drawBackBar('light', back);

    await userEvent.press(screen.getByLabelText(BACK));

    expect(back).toHaveBeenCalledTimes(1);
  });
});
