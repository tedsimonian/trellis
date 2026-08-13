import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { drawn, holdDown, styleOf, type Drawn } from './drawn.test-helper';
import { SeasonButton } from './icons';

/**
 * The ringed season control, proved against the day bar the system draws it in.
 *
 * It is the one place in this product an icon stands alone outside back, close
 * and camera, so what it has instead of a word is the ring: a boundary that says
 * "this is a control" where a bare pair of circles would read as decoration.
 * Every case below is about that ring, its glyph, or the target under both.
 */

/** The palette every case below is drawn in, and read against. */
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

/** Both palettes, because a colour is the half of this the light theme cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What a screen reader says in place of the rings, in the system's own words. */
const THE_WHOLE_SEASON = 'The whole season';

/**
 * Draws the control on its own.
 *
 * @param scheme - The palette to draw it in.
 * @returns The control, as the renderer hands it back.
 */
async function drawSeason(scheme: ColorScheme): Promise<Drawn> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SeasonButton label={THE_WHOLE_SEASON} onPress={() => undefined} />
    </ThemeProvider>,
  );
  return screen.getByRole('button', { name: THE_WHOLE_SEASON });
}

/**
 * The colour each ring of the glyph is stroked in.
 *
 * React Native SVG resolves no inherited colour, so the two rings carry the
 * colour themselves and this is where a test can see it. Reading the strokes
 * rather than the component's prop is what proves the colour reached the shape.
 *
 * @returns One stroke per ring, outermost first.
 */
function glyphStrokes(): readonly unknown[] {
  const control = screen.getByRole('button', { name: THE_WHOLE_SEASON });
  const glyph = drawn(control.children[0], 'season glyph');
  return glyph.children.map((ring): unknown => drawn(ring, 'season ring').props['stroke']);
}

describe.each(SCHEMES)('the season control, in %s', (scheme) => {
  it('is a circle, and the same width as it is tall', async () => {
    const style = styleOf(await drawSeason(scheme));

    expect(style['width']).toBe(style['height']);
    expect(style['borderRadius']).toBe(tokens.radius.pill);
  });

  it('draws its boundary in the strong border colour, at the meaningful weight', async () => {
    // `.day .bar .season` in `screens-season-today.html` draws 2, and the weight
    // scale has nothing between the hairline and the meaningful rule. The app
    // drew 1.5 until 2026-08-13, which is a step the system does not publish.
    const style = styleOf(await drawSeason(scheme));

    expect(style['borderColor']).toBe(color('border.strong', scheme));
    expect(style['borderWidth']).toBe(tokens.border.meaningful);
  });

  it('reaches the system’s target floor without drawing to it', async () => {
    // The ring is smaller than the floor, because it sits in a day bar that is
    // smaller still. `hitSlop` is what a finger gets, and it is the difference
    // shared out on every side.
    const control = await drawSeason(scheme);
    const style = styleOf(control);
    const drawnWidth = style['width'];

    expect(typeof drawnWidth).toBe('number');
    expect(drawnWidth).toBeLessThan(tokens.touch.min);
    expect(Number(drawnWidth) + 2 * Number(control.props['hitSlop'])).toBe(tokens.touch.min);
  });

  it('draws the season as two rings, one inside the other', async () => {
    // A cycle, which is what the concentric pair says without a word. One ring
    // would be a dot in a circle and say nothing.
    await drawSeason(scheme);

    expect(glyphStrokes()).toHaveLength(2);
  });

  it('is muted until it is pressed, and then comes up to the primary ink', async () => {
    const control = await drawSeason(scheme);

    expect(glyphStrokes()).toStrictEqual([
      color('text.muted', scheme),
      color('text.muted', scheme),
    ]);

    await holdDown(control);

    expect(styleOf(screen.getByRole('button', { name: THE_WHOLE_SEASON }))['borderColor']).toBe(
      color('text.primary', scheme),
    );
    expect(glyphStrokes()).toStrictEqual([
      color('text.primary', scheme),
      color('text.primary', scheme),
    ]);
  });

  it('says where it goes, because there is no word beside the rings', async () => {
    const control = await drawSeason(scheme);

    expect(control.props['accessibilityLabel']).toBe(THE_WHOLE_SEASON);
  });

  it('runs its handler', async () => {
    const pressed = vi.fn();
    palette.scheme = scheme;
    await render(
      <ThemeProvider>
        <SeasonButton label={THE_WHOLE_SEASON} onPress={pressed} />
      </ThemeProvider>,
    );

    await userEvent.press(screen.getByRole('button', { name: THE_WHOLE_SEASON }));

    expect(pressed).toHaveBeenCalledTimes(1);
  });
});
