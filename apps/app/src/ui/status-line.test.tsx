import { render, screen } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { STATUS_INK_ROLE, type StatusMark, type StatusRole } from '../day/card';
import { ThemeProvider, textStyle } from '../theme';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';
import { STATUS_GLYPH, STATUS_GLYPH_SIZE, StatusLine } from './status-line';

/**
 * The status line, proved not to be the pill it used to be drawn as.
 *
 * The captain marked the fault on 2026-08-11: the kicker over a job's headline
 * sat indented from the headline's own left edge. The cause was the shared
 * stylesheet's `.tag`, which is a pill and carries nine pixels of padding down
 * its left side; `.statusline` is a different component with no box at all. So
 * every case below is about the absence of the box, and the one that would fail
 * if somebody reached for the pill again is the first.
 */

/** The palette every case below is drawn in. */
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

/** Both palettes, because the ink is the whole of what this component draws. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** A phrase in the shape a kicker actually carries. */
const PHRASE = 'Frost before Thursday';

/**
 * Every glyph the set assigns, which is one per status.
 *
 * Typed against the union rather than derived from it, so a seventh status
 * added to `StatusMark` fails to compile here until somebody says which shape
 * it draws.
 */
const ALL_MARKS: readonly StatusMark[] = ['alert', 'frost', 'heat', 'clock', 'leaf', 'question'];

/**
 * Draws one status line.
 *
 * @param mark - The glyph before the words, which names the status.
 * @param role - Which status hue writes it.
 * @param scheme - The palette to draw it in.
 * @returns The line's own root, which is where the box would be if there were one.
 */
async function drawLine(
  mark: StatusMark,
  role: StatusRole = 'growth',
  scheme: ColorScheme = 'light',
): Promise<Drawn> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <StatusLine mark={mark} phrase={PHRASE} role={role} />
    </ThemeProvider>,
  );
  return drawn(screen.getByText(PHRASE).parent, 'status line');
}

describe('the status line is not a pill', () => {
  it('pads nothing down its left side, so the glyph starts where the headline starts', async () => {
    const style = styleOf(await drawLine('frost'));

    expect(style['paddingLeft']).toBeUndefined();
    expect(style['paddingHorizontal']).toBeUndefined();
    expect(style['marginLeft']).toBeUndefined();
  });

  it('draws no surface and no boundary, because the ink is the whole signal', async () => {
    const style = styleOf(await drawLine('frost'));

    expect(style['backgroundColor']).toBeUndefined();
    expect(style['borderRadius']).toBeUndefined();
    expect(style['borderWidth']).toBeUndefined();
  });
});

describe('what the status line draws', () => {
  it('sets the words at the step the system names for a kicker', async () => {
    await drawLine('leaf');

    expect(styleOf(screen.getByText(PHRASE))).toMatchObject(textStyle('label'));
  });

  it.each(SCHEMES)('writes the words in the status ink, in %s', async (scheme) => {
    await drawLine('alert', 'late', scheme);

    expect(styleOf(screen.getByText(PHRASE))['color']).toBe(color(STATUS_INK_ROLE.late, scheme));
  });

  it.each(SCHEMES)('strokes the glyph in that same ink, in %s', async (scheme) => {
    // React Native SVG resolves no inherited colour, so a glyph that took its
    // own hue would silently disagree with the words beside it.
    const line = await drawLine('frost', 'cold', scheme);
    const glyph = drawn(line.children[0], 'status glyph');

    for (const shape of glyph.children) {
      expect(drawn(shape, 'status glyph shape').props['stroke']).toBe(
        color(STATUS_INK_ROLE.cold, scheme),
      );
    }
  });

  it('draws the glyph at the size the design system sets beside 13px text', async () => {
    const line = await drawLine('frost');
    const glyph = drawn(line.children[0], 'status glyph');

    expect(glyph.props['width']).toBe(STATUS_GLYPH_SIZE);
    expect(glyph.props['height']).toBe(STATUS_GLYPH_SIZE);
  });

  it.each(ALL_MARKS)('draws a glyph beside the words on the %s status', async (mark) => {
    // The heat line is the case the set was completed for: frost and heat share
    // the blue, so a heat line drawn with a snowflake, or drawn with no mark at
    // all, is the failure the flame exists to prevent.
    const line = await drawLine(mark, 'cold');

    expect(line.children).toHaveLength(2);
    expect(drawn(line.children[0], 'status glyph').props['width']).toBe(STATUS_GLYPH_SIZE);
  });

  it('draws a different shape for every status', () => {
    // One status, one glyph, and no second opinion. A shape standing for two
    // states leaves the six unreadable at a glance, which is the whole reason
    // the design system assigned them one at a time.
    const shapes = ALL_MARKS.map((mark) => STATUS_GLYPH[mark]);

    expect(new Set(shapes).size).toBe(ALL_MARKS.length);
  });
});
