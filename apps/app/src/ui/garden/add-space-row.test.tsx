import { fireEvent, render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ADD_A_SPACE } from '../../garden/copy';
import { ThemeProvider } from '../../theme';
import { styleOf, type Drawn } from '../drawn.test-helper';
import { AddSpaceRow } from './add-space-row';

/**
 * The row under a garden of one space, which is the one way in to describing a
 * second one on the one shape of the tab that is not the overview.
 *
 * `garden/add-entry.test.ts` holds which rung draws it and `garden/screen.test.ts`
 * holds the invariant the two shapes add up to. What no pure module can say is
 * whether the row really carries a control a gardener can press, and that is
 * the whole of what this file reads: the switcher row was the only way in from
 * one space up, so a row that drew its words and no press would freeze a garden
 * at one bed with nothing anywhere failing.
 */

/** The palette the row is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved, so a test can name the palette it reads. */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a boundary on a sunken surface is where a weak pair shows. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/**
 * Draws the row in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @param onAdd - What pressing the control does.
 */
async function drawTheRow(scheme: ColorScheme, onAdd: () => void = () => undefined): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <AddSpaceRow onAdd={onAdd} />
    </ThemeProvider>,
  );
}

/**
 * The pressable the row is built around.
 *
 * @returns The control the words sit inside.
 * @throws {Error} When the words are not inside a control at all.
 */
function theControl(): Drawn {
  let node: Drawn | null = screen.getByText(ADD_A_SPACE);
  while (node !== null && node.props['accessibilityRole'] !== 'button') node = node.parent;
  if (node === null) throw new Error('The row that adds a space is not a control.');
  return node;
}

describe('the row that adds a space', () => {
  it('is a control a gardener can press, and says what it opens', async () => {
    let opened = 0;
    await drawTheRow('light', () => {
      opened += 1;
    });

    await fireEvent.press(screen.getByRole('button', { name: ADD_A_SPACE }));

    expect(opened).toBe(1);
  });
});

describe.each(SCHEMES)('the row as it draws itself in %s', (scheme) => {
  it('stands the control at the touch floor, on its own sunken pill', async () => {
    // A pill rather than the dashed box the design system draws for the add
    // card, because the box belongs to the overview and this row holds one
    // control under a bed. The floor is the touch minimum and not the label
    // chip's own height: there is no drawing here for a shorter control to keep
    // in step with, so the control is drawn at the size it is pressed at.
    await drawTheRow(scheme);

    expect(styleOf(theControl())).toMatchObject({
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.meaningful,
      minHeight: tokens.touch.min,
    });
  });

  it('sets its words in secondary ink, so the bed above it stays the subject', async () => {
    await drawTheRow(scheme);

    expect(styleOf(screen.getByText(ADD_A_SPACE))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.titleSmall.size,
    });
  });
});
