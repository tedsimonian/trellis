import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { drawn, holdDown, styleOf, type Drawn } from './drawn.test-helper';
import { PickGroup, PickRow, SQUARED_CORNER } from './pick-row';

/**
 * The row a list of settings is built out of, proved against `.pickrow` in
 * `ds-shared.css` rather than against itself.
 *
 * Five shapes out of one component, and the difference between them is what this
 * file is careful about: the chevron follows the handler and never the shape, so
 * a row with nothing to lead to has to come out as a plain box with no button in
 * it at all, and a row whose press is itself the whole change has to come out as
 * a button with no chevron on it. Those are the two cases a snapshot would have
 * passed.
 *
 * `onOpen` and `onPress` are what tell the last pair apart, and both halves are
 * measured: a row that opens a picker states its answer **and** draws a mark,
 * and a row that turns its answer over states the same answer and draws none.
 *
 * The one figure below that is no longer the card's is the inset, and it is
 * derived here rather than imported from the module it is measured against: a
 * case that reads its expectation off `PICK_ROW_INSET` moves with that constant
 * and can no longer fail on the figure at all. See `ROW_INSET` below, and
 * `PICK_ROW_INSET` in `./pick-row-inset` for why it parted from the card on 5
 * September 2026.
 */

/**
 * How far a row's own words stand from the edge of the list, in dp.
 *
 * The two figures the cards publish, added the way `PICK_ROW_INSET` adds them:
 * `.btn-choice` insets its label by `space.md` inside a `border.meaningful`, and
 * a row draws no boundary, so it pays that width itself to start its name where
 * a choice control beside it starts its label. Written out here so this file
 * measures the row against the cards rather than against the row.
 */
const ROW_INSET = tokens.space.md + tokens.border.meaningful;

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

/**
 * How many drawn marks stand at the end of a row.
 *
 * A chevron and a tick are both one `Svg`, and which of the two a row carries is
 * the claim each case names for itself. This counts them, so a row that carries
 * neither can be told from one that carries either.
 *
 * @param root - The row.
 * @returns How many marks it drew.
 */
function marksUnder(root: Drawn): number {
  let found = 0;
  for (const child of root.children) {
    if (typeof child === 'string') continue;
    found += child.type === 'Svg' ? 1 : marksUnder(child);
  }
  return found;
}

/** Two rows of a list of answers, which is what the hours of the daily message are. */
const SEVEN = '7:00';
const EIGHT = '8:00';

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
    await draw(<PickRow caption={MANAGE} label={SPACES} onOpen={() => undefined} />, scheme);

    expect(styleOf(screen.getByRole('button', { name: `${SPACES}, ${MANAGE}` }))).toMatchObject({
      alignItems: 'center',
      borderRadius: tokens.radius.sm,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: ROW_INSET,
      paddingVertical: tokens.space.xs,
    });
  });

  it('sets the name at the control-label step and its sentence one step below', async () => {
    await draw(<PickRow caption={MANAGE} label={SPACES} onOpen={() => undefined} />, scheme);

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
    await draw(<PickRow caption={MANAGE} label={SPACES} onOpen={pressed} />, scheme);

    await userEvent.press(screen.getByRole('button', { name: `${SPACES}, ${MANAGE}` }));

    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('takes a step along the ink ramp when it is held, never a change of opacity', async () => {
    await draw(<PickRow caption={MANAGE} label={SPACES} onOpen={() => undefined} />, scheme);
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
      paddingHorizontal: ROW_INSET,
      paddingVertical: tokens.space.xs,
    });
  });
});

describe.each(SCHEMES)('a row in a list of answers, in %s', (scheme) => {
  it('fills the row that stands and ticks it, and does neither to the others', async () => {
    // `screens-daily-message.html` is explicit that both are needed and neither
    // may be dropped: `bg.sunken` on the canvas measures 1.11 in light and 1.06
    // in dark, so it carries nothing on its own, and without it the tick has no
    // row to sit in.
    await draw(
      <>
        <PickRow label={SEVEN} onPress={() => undefined} selected />
        <PickRow label={EIGHT} onPress={() => undefined} selected={false} />
      </>,
      scheme,
    );

    const standing = screen.getByRole('button', { name: SEVEN });
    const other = screen.getByRole('button', { name: EIGHT });

    expect(styleOf(standing)['backgroundColor']).toBe(color('bg.sunken', scheme));
    expect(styleOf(other)['backgroundColor']).toBeUndefined();
  });

  it('announces the answer that stands as well as drawing it', async () => {
    await draw(
      <>
        <PickRow label={SEVEN} onPress={() => undefined} selected />
        <PickRow label={EIGHT} onPress={() => undefined} selected={false} />
      </>,
      scheme,
    );

    expect(screen.getByRole('button', { name: SEVEN }).props['accessibilityState']).toMatchObject({
      selected: true,
    });
    expect(screen.getByRole('button', { name: EIGHT }).props['accessibilityState']).toMatchObject({
      selected: false,
    });
  });

  it('promises no destination, because a list of answers leads nowhere', async () => {
    // The chevron and the tick are two different claims. A row in a list of
    // answers carries the one that is true of it, so the row that stands draws a
    // mark and the row that does not draws nothing at all. The same row with no
    // answer to give would carry a chevron, which is the case above.
    await draw(
      <>
        <PickRow label={SEVEN} onPress={() => undefined} selected />
        <PickRow label={EIGHT} onPress={() => undefined} selected={false} />
      </>,
      scheme,
    );

    expect(marksUnder(drawn(screen.getByText(SEVEN).parent?.parent, 'row that stands'))).toBe(1);
    expect(marksUnder(drawn(screen.getByText(EIGHT).parent?.parent, 'row that does not'))).toBe(0);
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

  it('promises no destination where the press is itself the whole change', async () => {
    // The answer moves on the row the gardener pressed, so there is nowhere to
    // go and nothing to promise. This is the half a chevron drawn from the
    // handler's mere presence would get wrong, and it is the whole reason the
    // two handlers are two rather than one prop with a flag beside it.
    await draw(<PickRow label={THEME} onPress={() => undefined} value={SYSTEM} />, scheme);

    expect(marksUnder(drawn(screen.getByText(THEME).parent?.parent, 'row'))).toBe(0);
  });

  it('draws the chevron beside the answer where a picker stands behind it', async () => {
    // The settings row every other product draws, and the one a row could not
    // be until 6 September 2026: the gardener reads the answer without a press
    // and changes it with one.
    await draw(<PickRow label={THEME} onOpen={() => undefined} value={SYSTEM} />, scheme);

    expect(screen.getByText(SYSTEM)).toBeTruthy();
    expect(marksUnder(drawn(screen.getByText(THEME).parent?.parent, 'row'))).toBe(1);
  });
});

describe('a group', () => {
  it('draws its heading as an uppercase kicker in the quiet ink', async () => {
    await draw(<PickGroup label={YOUR_GARDEN} rows={[{ label: ZONE }]} />, 'light');

    // `labelSmall`, which is what `component-surfaces.html` draws all three of
    // this tab's headings at, down to the 0.9 tracking. It was `label`, one step
    // up, until 2026-08-18.
    expect(styleOf(screen.getByText(YOUR_GARDEN))).toMatchObject({
      color: color('text.muted', 'light'),
      fontSize: tokens.type.scale.labelSmall.size,
      fontWeight: tokens.type.scale.labelSmall.weight,
      letterSpacing: tokens.type.scale.labelSmall.letterSpacing,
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
