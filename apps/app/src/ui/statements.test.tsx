import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';
import { Statement } from './statements';

/**
 * The ringed check, proved to be the mark the states card draws.
 *
 * `component-states.html` draws `.day .rest .mark` as a 44dp circle with a 2dp
 * border and a 22dp check inside it, and both the ring and the check are
 * `text.primary`. On 2026-08-10 the app drew the pair in `status.growth.base`,
 * which is a status hue on a mark that reports no status, and the scarcest
 * colour in the palette besides. The geometry was corrected when
 * `icon.size["2xl"]` landed, so this file holds all three at once: a colour is
 * chosen by whoever draws the mark rather than by the icon, and the only place
 * that choice is readable is the drawn tree.
 */

/** The palette the statement is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the mark in a named
 * palette, which is the whole of what it needs from the theme.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because ink swaps ends between them and the mark has to follow. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the quiet day says, which is also how the statement is found. */
/** The day the statement is drawn on. Nothing here is dated, so it only has to be a day. */
const TODAY = '2026-08-12';

const SENTENCE = 'Nothing needs you today.';

/**
 * Draws the quiet day in one palette.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheStatement(scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <Statement next={null} sentence={SENTENCE} today={TODAY} />
    </ThemeProvider>,
  );
}

/**
 * The drawing at the head of the statement, which is the mark.
 *
 * @returns The drawing's own element.
 */
function markDrawing(): Drawn {
  const statement = drawn(screen.getByText(SENTENCE).parent, 'statement');
  return drawn(statement.children[0], 'ringed check');
}

/**
 * The first shape of one kind anywhere under an element, or nothing.
 *
 * @param root - The element to search under.
 * @param type - `Circle` for the ring, `Path` for the check.
 * @returns That shape's props, or null where the drawing has no such shape.
 */
function findShape(root: Drawn, type: string): Record<string, unknown> | null {
  for (const child of root.children) {
    if (typeof child === 'string') continue;
    if (child.type === type) return child.props;
    const deeper = findShape(child, type);
    if (deeper !== null) return deeper;
  }
  return null;
}

/**
 * One shape of the mark.
 *
 * The check sits inside a group that places and scales it, so neither shape can
 * be read off the drawing's own children.
 *
 * @param root - The element to search under.
 * @param type - `Circle` for the ring, `Path` for the check.
 * @returns That shape's props, as the renderer resolved them.
 * @throws {Error} When the drawing has no shape of that kind.
 */
function shapeUnder(root: Drawn, type: 'Circle' | 'Path'): Record<string, unknown> {
  const shape = findShape(root, type);
  if (shape === null) throw new Error(`The mark drew no ${type}.`);
  return shape;
}

describe.each(SCHEMES)('the ringed check as it draws itself in %s', (scheme) => {
  it('is the size the system rings it at, rather than a circle inside an icon box', async () => {
    await drawTheStatement(scheme);

    expect(markDrawing().props).toMatchObject({
      height: tokens.icon.size['2xl'],
      width: tokens.icon.size['2xl'],
    });
  });

  it('strikes the ring so that the drawn edge is that size and no smaller', async () => {
    await drawTheStatement(scheme);

    const ring = shapeUnder(markDrawing(), 'Circle');
    const radius = ring['r'];
    const stroke = ring['strokeWidth'];
    if (typeof radius !== 'number' || typeof stroke !== 'number') {
      throw new Error('The ring was drawn without a radius or without a stroke.');
    }

    // A stroke straddles its own path, so the outer edge is a stroke wider than
    // the circle itself. Two of those halves and the diameter make the mark.
    expect(radius * 2 + stroke).toBe(tokens.icon.size['2xl']);
  });

  it('rings it in ink at the meaningful line weight', async () => {
    await drawTheStatement(scheme);

    expect(shapeUnder(markDrawing(), 'Circle')).toMatchObject({
      stroke: color('text.primary', scheme),
      strokeWidth: tokens.border.meaningful,
    });
  });

  it('draws the check inside it in the same ink', async () => {
    await drawTheStatement(scheme);

    expect(shapeUnder(markDrawing(), 'Path')['stroke']).toBe(color('text.primary', scheme));
  });

  it('spends none of the growth hue on it, which is what the crops are drawn in', async () => {
    await drawTheStatement(scheme);

    expect(shapeUnder(markDrawing(), 'Circle')['stroke']).not.toBe(
      color('status.growth.base', scheme),
    );
  });
});

describe('the sentence the statement fills the stage with', () => {
  it('takes the step the system keeps for the stage, in the bundled serif', async () => {
    await drawTheStatement('light');

    // `displayStage`, whose stated use is the task in hand or the reason there
    // is none. A quiet day is the reason there is none, and it says what the
    // garden is rather than asking for anything, which is the half of the type
    // rule the serif carries.
    expect(styleOf(screen.getByText(SENTENCE))).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayStage.size,
      fontWeight: tokens.type.scale.displayStage.weight,
      lineHeight: tokens.type.scale.displayStage.lineHeight,
    });
  });
});
