import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { styleOf } from './drawn.test-helper';
import { CountedField } from './counted-field';

/** Which palette the mocked theme answers with, so no sensor is reached for. */
const palette: { scheme: ColorScheme } = { scheme: 'light' };

vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The counted field, mounted, because the half worth proving is not a decision.
 *
 * How a stepper reaches a screen reader is platform wiring rather than a rule,
 * so no pure module can hold it. The field carried
 * `accessibilityRole="adjustable"` and no action to answer the swipe that role
 * announces, which is a gesture the product promised and did not keep; on
 * Android the role would not have been announced at all, because the row is not
 * an accessibility element and making it one would have swallowed both targets.
 * What is drawn instead is Android's own shape, and this file is what stops the
 * inert version coming back.
 */

/** What each press left behind, in the order it arrived. */
async function drawTheField(
  count: number,
  fewerDisabled: boolean,
  scheme: ColorScheme = 'light',
): Promise<readonly string[]> {
  const moves: string[] = [];
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <CountedField
        fewerDisabled={fewerDisabled}
        fewerLabel="One fewer"
        moreLabel="One more"
        noun="Radish"
        onFewer={() => moves.push('fewer')}
        onMore={() => moves.push('more')}
        value={count}
      />
    </ThemeProvider>,
  );
  return moves;
}

describe('the counted field as a screen reader meets it', () => {
  it('offers two controls and promises no gesture it cannot answer', async () => {
    // The row itself states nothing and is not a node, so each target stays
    // reachable on its own. A role here would have cost the gardener both.
    await drawTheField(8, false);

    expect(screen.getByLabelText('One fewer')).toBeTruthy();
    expect(screen.getByLabelText('One more')).toBeTruthy();
    expect(screen.queryByLabelText('8 Radish')?.props['accessibilityRole']).toBeUndefined();
  });

  it('says the count and what is being counted as one thing, not as two', async () => {
    // Two text nodes read out separately are "8" and then "Radish", which is
    // the number stranded from the thing it counts.
    await drawTheField(8, false);
    const value = screen.getByLabelText('8 Radish');

    expect(value.props['accessible']).toBe(true);
    expect(value.props['accessibilityLiveRegion']).toBe('polite');
  });

  it('tells the reader the count moved, without being asked again', async () => {
    // The live region is the whole of that: pressing a target changes what the
    // node says, and Android announces the change.
    await drawTheField(9, false);

    expect(screen.getByLabelText('9 Radish')).toBeTruthy();
    expect(screen.queryByLabelText('8 Radish')).toBeNull();
  });

  it('says the shut target is shut rather than only drawing it so', async () => {
    await drawTheField(1, true);

    expect(screen.getByLabelText('One fewer').props['accessibilityState']).toMatchObject({
      disabled: true,
    });
  });

  it('presses each target once and reports which one moved', async () => {
    const moves = await drawTheField(8, false);

    await userEvent.press(screen.getByLabelText('One more'));
    await userEvent.press(screen.getByLabelText('One fewer'));

    expect(moves).toStrictEqual(['more', 'fewer']);
  });

  it('answers no press at all from the shut target', async () => {
    const moves = await drawTheField(1, true);

    await userEvent.press(screen.getByLabelText('One fewer'));

    expect(moves).toStrictEqual([]);
  });

  it.each(['light', 'dark'] as const)(
    'draws both targets square at the control size, in %s',
    async (scheme) => {
      // `component-inputs.html`: "Two 56dp targets with the value between them,
      // which works with gloves on." Square, so the width is the same token.
      await drawTheField(8, false, scheme);

      for (const label of ['One fewer', 'One more']) {
        const style = styleOf(screen.getByLabelText(label));

        expect(style['height']).toBe(tokens.touch.control);
        expect(style['width']).toBe(tokens.touch.control);
        expect(style['borderWidth']).toBe(tokens.border.meaningful);
      }
    },
  );

  it('draws the shut target on the sunken step rather than greying its label out', async () => {
    // A shut control is `bg.sunken`, which is what the controls card draws. It
    // still occupies its place, so the value does not move at the floor.
    await drawTheField(1, true);

    expect(styleOf(screen.getByLabelText('One fewer'))['backgroundColor']).toBe(
      color('bg.sunken', 'light'),
    );
    expect(styleOf(screen.getByLabelText('One more'))['backgroundColor']).toBe(
      color('bg.raised', 'light'),
    );
  });
});
