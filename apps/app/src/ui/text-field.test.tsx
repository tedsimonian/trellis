import { render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { styleOf } from './drawn.test-helper';
import { TextField } from './text-field';

/**
 * The one free-text field this product has, read off the drawing rather than off
 * the card it came from.
 *
 * The inset is the one figure of `component-inputs.html` this field no longer
 * follows, on the captain's playtest of 5 September 2026: the card publishes 16,
 * and the words read as standing hard against the field's left edge. Nothing
 * anywhere could fail if that figure went back, because no test mounted this
 * component at all, and a picture of a field whose words move eight dp is a
 * difference a structural comparison scores as a match. So the claim is made
 * here, where it can fail.
 *
 * It is derived rather than restated, which is the rule `pick-row.test.tsx`
 * already keeps about the same day's other inset: a case that reads its
 * expectation off the constant it is checking moves with that constant and can
 * no longer fail on the figure.
 */

/**
 * How far a boxed answer insets its words, in dp.
 *
 * The captain's reading said as arithmetic: a field whose words start less than
 * a screen gutter inside its own glass does not read as boxed, because the
 * unboxed prose above it already starts that far in. So the inset is the
 * smallest step of the space scale that clears `layout.screenGutter`, which is
 * derived from the two figures the design system publishes rather than chosen
 * to match a picture.
 */
const FIELD_INSET = Object.values(tokens.space)
  .filter((step) => step > tokens.layout.screenGutter)
  .reduce((smallest, step) => Math.min(smallest, step));

/** The palette every case below is drawn in. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a field at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the naming screen asks for, in its own words. */
const LABEL = 'What you call this space';

/** What a gardener has already typed into it. */
const TYPED = 'Back yard raised bed';

/** Draws the field on its own. */
async function drawField(): Promise<void> {
  await render(
    <ThemeProvider>
      <TextField
        label={LABEL}
        onChange={() => undefined}
        onSubmit={() => undefined}
        value={TYPED}
      />
    </ThemeProvider>,
  );
}

describe('the free-text field', () => {
  it('stands the words it holds further inside its glass than the gutter the prose beside them starts at', async () => {
    await drawField();

    const field = screen.getByLabelText(LABEL);

    // The defect the captain played, said as the one comparison that decides
    // it: a boxed answer that insets its words by less than the screen's own
    // gutter puts them nearer the glass than the unboxed sentence above them.
    expect(styleOf(field)['paddingHorizontal']).toBeGreaterThan(tokens.layout.screenGutter);
    expect(styleOf(field)['paddingHorizontal']).toBe(FIELD_INSET);
  });

  it('keeps every other figure of the box the card draws', async () => {
    await drawField();

    // The inset is the whole of the departure. The height, the corner and the
    // boundary are the card's own and stay its own, so a wider inset cannot
    // arrive as a redrawn field.
    expect(styleOf(screen.getByLabelText(LABEL))).toMatchObject({
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      minHeight: tokens.touch.control,
    });
  });
});
