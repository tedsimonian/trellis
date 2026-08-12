import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { drawn, holdDown, styleOf } from './drawn.test-helper';
import { PickGroup, PickRow, SQUARED_CORNER } from './pick-row';

/**
 * The row a list of settings is built out of, proved against `.pickrow` in
 * `ds-shared.css` rather than against itself.
 *
 * Three shapes out of one component, and the difference between them is what
 * this file is careful about: the chevron follows the destination and never the
 * shape, so a row with nothing to lead to has to come out as a plain box with no
 * button in it at all. That is the case a snapshot would have passed.
 */

/** The palette every case below is drawn in, and read against. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a row at all.
 */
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

/** The row the design system draws first, in its own words. */
const ZONE = 'Zone 8b';
const LAST_FROST = 'Last frost around 12 April';

/** The row that leads somewhere. */
const SPACES = '8 spaces';
const MANAGE = 'Add, rename or archive a space';

/** The row whose answer stands on the right. */
const THEME = 'Theme';
const SYSTEM = 'System';

/** The heading over a group. */
const YOUR_GARDEN = 'Your garden';

/**
 * Draws one thing on its own.
 *
 * @param surface - What to draw.
 * @param scheme - The palette to draw it in.
 */
async function draw(surface: React.JSX.Element, scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(<ThemeProvider>{surface}</ThemeProvider>);
}

describe.each(SCHEMES)('a row that leads somewhere, in %s', (scheme) => {
  it('is one box at the control height, with the card’s own padding and corner', async () => {
    await draw(<PickRow caption={MANAGE} label={SPACES} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByRole('button', { name: `${SPACES}, ${MANAGE}` }))).toMatchObject({
      alignItems: 'center',
      borderRadius: tokens.radius.sm,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    });
  });

  it('sets the name at the control-label step and its sentence one step below', async () => {
    await draw(<PickRow caption={MANAGE} label={SPACES} onPress={() => undefined} />, scheme);

    expect(styleOf(screen.getByText(SPACES))).toMatchObject({
      color: color('text.primary', scheme),
      fontSize: tokens.type.scale.titleMedium.size,
      lineHeight: tokens.type.scale.titleMedium.lineHeight,
    });
    expect(styleOf(screen.getByText(MANAGE))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
    });
  });

  it('runs its handler', async () => {
    const pressed = vi.fn();
    await draw(<PickRow caption={MANAGE} label={SPACES} onPress={pressed} />, scheme);

    await userEvent.press(screen.getByRole('button', { name: `${SPACES}, ${MANAGE}` }));

    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('takes a step along the ink ramp when it is held, never a change of opacity', async () => {
    await draw(<PickRow caption={MANAGE} label={SPACES} onPress={() => undefined} />, scheme);
    const row = screen.getByRole('button', { name: `${SPACES}, ${MANAGE}` });

    await holdDown(row);

    expect(styleOf(row)).toMatchObject({ backgroundColor: color('bg.sunken', scheme) });
    expect(styleOf(row)['opacity']).toBeUndefined();
  });
});

describe('a row that leads nowhere', () => {
  it('is not a button, so nothing about it promises a destination', async () => {
    await draw(<PickRow caption={LAST_FROST} label={ZONE} />, 'light');

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps the same box, so a list of rows stays one list', async () => {
    await draw(<PickRow caption={LAST_FROST} label={ZONE} />, 'light');

    expect(styleOf(drawn(screen.getByText(ZONE).parent?.parent, 'row'))).toMatchObject({
      borderRadius: tokens.radius.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    });
  });
});

describe.each(SCHEMES)('a row whose answer stands on the right, in %s', (scheme) => {
  it('states the answer in words at the secondary step', async () => {
    await draw(<PickRow label={THEME} onPress={() => undefined} value={SYSTEM} />, scheme);

    expect(styleOf(screen.getByText(SYSTEM))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
    });
  });

  it('names itself and its answer together to a screen reader', async () => {
    await draw(
      <PickRow
        hint={`Changes it to Dark`}
        label={THEME}
        onPress={() => undefined}
        value={SYSTEM}
      />,
      scheme,
    );

    const row = screen.getByRole('button', { name: `${THEME}, ${SYSTEM}` });
    expect(row.props['accessibilityHint']).toBe('Changes it to Dark');
  });
});

describe('a group', () => {
  it('draws its heading as an uppercase kicker in the quiet ink', async () => {
    await draw(<PickGroup label={YOUR_GARDEN} rows={[{ label: ZONE }]} />, 'light');

    expect(styleOf(screen.getByText(YOUR_GARDEN))).toMatchObject({
      color: color('text.muted', 'light'),
      fontSize: tokens.type.scale.label.size,
      fontWeight: tokens.type.scale.label.weight,
      letterSpacing: tokens.type.scale.label.letterSpacing,
      textTransform: 'uppercase',
    });
  });

  it('puts a hairline between two rows and never above the first', async () => {
    // `.pickrow + .pickrow` is a rule about position, which is why the group
    // decides it rather than the caller: a row added at the head of a list would
    // otherwise arrive undivided and leave the row under it divided.
    await draw(
      <PickGroup label={YOUR_GARDEN} rows={[{ label: ZONE }, { label: SPACES }]} />,
      'light',
    );

    const first = styleOf(drawn(screen.getByText(ZONE).parent?.parent, 'first row'));
    const second = styleOf(drawn(screen.getByText(SPACES).parent?.parent, 'second row'));

    expect(first['borderTopWidth']).toBeUndefined();
    expect(second).toMatchObject({
      borderTopColor: color('border.hairline', 'light'),
      borderTopWidth: tokens.border.hairline,
    });
  });

  it('squares the corners of every row but the first, as the same rule does', async () => {
    await draw(
      <PickGroup label={YOUR_GARDEN} rows={[{ label: ZONE }, { label: SPACES }]} />,
      'light',
    );

    expect(styleOf(drawn(screen.getByText(ZONE).parent?.parent, 'first row'))).toMatchObject({
      borderRadius: tokens.radius.sm,
    });
    expect(styleOf(drawn(screen.getByText(SPACES).parent?.parent, 'second row'))).toMatchObject({
      borderRadius: SQUARED_CORNER,
    });
  });
});
