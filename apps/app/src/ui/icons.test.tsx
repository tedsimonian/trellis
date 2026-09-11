import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { drawn, holdDown, styleOf, type Drawn } from './drawn.test-helper';
import {
  CheckIcon,
  CrossIcon,
  MinusIcon,
  PlusIcon,
  RingedCheck,
  SeasonButton,
  TasksIcon,
} from './icons';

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

/**
 * Every path an icon drew, read off the rendered tree.
 *
 * @param element - The drawn icon, or a branch of it.
 * @returns The `d` of every path under it.
 */
function pathsOf(element: Drawn): readonly unknown[] {
  const here = element.props['d'] === undefined ? [] : [element.props['d']];
  return element.children.reduce<readonly unknown[]>(
    (found, child) =>
      typeof child === 'string' ? found : [...found, ...pathsOf(drawn(child, 'a shape'))],
    here,
  );
}

/**
 * Draws one icon on its own and reads its paths.
 *
 * @param icon - The icon to draw.
 * @returns The `d` of every path in it.
 */
async function pathsIn(icon: React.JSX.Element): Promise<readonly unknown[]> {
  const view = await render(icon);
  return pathsOf(drawn(view.root, 'an icon'));
}

/**
 * The one tick this product draws.
 *
 * Until 17 August 2026 the Tasks tab drew a second path of its own, stroked at
 * 2.3, which was neither published weight. Captain's answer of 2026-08-17,
 * recorded in `data/decisions/icons2/tab-tick-second-path.md` and settled on
 * `component-navigation-rail.html`: two ticks that are almost but not quite the
 * same is a defect a gardener can see and cannot name. This is what stops a
 * second one coming back.
 */
describe('the tick', () => {
  /** The design system's canonical path, in the icon box's own units. */
  const CANONICAL = 'M4 12.5l5.2 5.2L20 6.4';

  /** The retired second path, held here so a return of it is a failure. */
  const RETIRED = 'M4.6 12.7l4.6 4.6L19.3 7.2';

  it('is the canonical one on the Tasks tab, and never the retired second path', async () => {
    const paths = await pathsIn(
      <TasksIcon color={color('text.primary', 'light')} size={tokens.icon.size.md} />,
    );

    expect(paths).toStrictEqual([CANONICAL]);
    expect(paths).not.toContain(RETIRED);
  });

  it('is the same path the two checks draw', async () => {
    expect(
      await pathsIn(
        <CheckIcon color={color('text.primary', 'light')} size={tokens.icon.size.md} />,
      ),
    ).toStrictEqual([CANONICAL]);
    expect(await pathsIn(<RingedCheck color={color('text.primary', 'light')} />)).toStrictEqual([
      CANONICAL,
    ]);
  });
});

/**
 * The counted field's two targets, which have to be a pair.
 *
 * The decrement drew the set's `close` until 21 August 2026, because the set
 * published no minus. A cross beside a plus reads as "delete this" beside "add
 * one", which is not the offer a stepper makes. The gap was raised in
 * `docs/design-requests/2026-08-13-counted-groups.md` and the captain answered
 * it on 21 August 2026 by giving the set a `minus`.
 *
 * A minus that is not exactly the plus's own bar is a second glyph pretending to
 * be one half of a pair, which is the same defect the tick above had and is not
 * something a gardener could name. So the two are stated here as one upright and
 * one bar, and each glyph is held to the parts it is made of.
 *
 * `CloseIcon` went with the answer. `icons.tsx` holds the glyphs this app draws
 * rather than a mirror of the published set, and nothing in the app shuts a
 * surface with a control: every dismissal is a scrim or a back control. The set
 * still publishes `close`, so the first surface that needs one brings the
 * component back from the card.
 */
describe('the counted field’s pair', () => {
  /** The upright of the plus, in the icon box's own units. */
  const UPRIGHT = 'M12 4.6v14.8';

  /** The bar the plus and the minus share, and the whole of the minus. */
  const BAR = 'M4.6 12h14.8';

  /**
   * The cross the decrement used to draw, held here so it can never take it back.
   *
   * The set still publishes `close`; this app no longer draws it anywhere, so
   * the glyph went with the answer rather than sitting in `icons.tsx` waiting
   * for a caller. That is what makes this constant worth keeping: it is the
   * only remaining record of the path the stepper must never return to.
   */
  const CROSS = 'M6 6l12 12M18 6L6 18';

  /** The ink both targets are stroked in. The pair is about shape, not colour. */
  const INK = color('text.primary', 'light');

  it('draws the plus as the upright and the bar together', async () => {
    expect(await pathsIn(<PlusIcon color={INK} size={tokens.icon.size.md} />)).toStrictEqual([
      `${UPRIGHT}${BAR}`,
    ]);
  });

  it('draws the minus as that same bar, and nothing else', async () => {
    const paths = await pathsIn(<MinusIcon color={INK} size={tokens.icon.size.md} />);

    expect(paths).toStrictEqual([BAR]);
    expect(paths).not.toContain(CROSS);
  });

  it('strokes both halves of the pair at the same weight', async () => {
    // The set gives both halves the heavier stroke, so a pair drawn at two
    // weights would be visible before it was explicable.
    const view = await render(<MinusIcon color={INK} size={tokens.icon.size.md} />);
    const bar = drawn(drawn(view.root, 'the minus').children[0], 'the bar');

    expect(bar.props['strokeWidth']).toBe(tokens.icon.strokeHeavy);
    expect(bar.props['strokeLinecap']).toBe('round');
  });
});

/**
 * The tick's pair, which the condition matrix asked for.
 *
 * The captain asked for it by name on 11 September 2026: "show a checkmark, and
 * a x mark based on which conditions your garden and environment meet with the
 * plant. So at a glance the user knows what is missing and what works." A row
 * drawn with nothing in it says the product forgot rather than that the garden
 * fails, so the cross is a real glyph.
 *
 * The cases below are the two ways a pair goes wrong, and both are the failures
 * the tick and the stepper above already record. It must be stroked exactly as
 * the tick is, or a card of eight marks is drawn at two weights; and it must not
 * be the retired `close` path, because that one means "shut this" and would read
 * as a control on a row that is a statement.
 */
describe('the cross a condition this garden does not meet is marked with', () => {
  /** The two strokes it is drawn as, in the icon box's own units. */
  const CROSS = 'M5.5 5.5l13 13M18.5 5.5l-13 13';

  /** The `close` the stepper retired on 21 August 2026, held so it cannot return. */
  const RETIRED_CLOSE = 'M6 6l12 12M18 6L6 18';

  /** The ink both marks are stroked in. The pair is about shape, not colour. */
  const INK = color('text.primary', 'light');

  it('draws its own two strokes, and never the retired close', async () => {
    const paths = await pathsIn(<CrossIcon color={INK} size={tokens.icon.size.sm} />);

    expect(paths).toStrictEqual([CROSS]);
    expect(paths).not.toContain(RETIRED_CLOSE);
  });

  it('is stroked exactly as the tick beside it is', async () => {
    // A card lists the same eight rows for every plant, so a tick and a cross
    // drawn at two weights is visible before it is explicable.
    const tick = await render(<CheckIcon color={INK} size={tokens.icon.size.sm} />);
    const cross = await render(<CrossIcon color={INK} size={tokens.icon.size.sm} />);
    const tickPath = drawn(drawn(tick.root, 'the tick').children[0], 'the tick path');
    const crossPath = drawn(drawn(cross.root, 'the cross').children[0], 'the cross path');

    expect(crossPath.props['strokeWidth']).toBe(tickPath.props['strokeWidth']);
    expect(crossPath.props['strokeWidth']).toBe(tokens.icon.strokeHeavy);
    expect(crossPath.props['strokeLinecap']).toBe(tickPath.props['strokeLinecap']);
    expect(crossPath.props['strokeLinejoin']).toBe(tickPath.props['strokeLinejoin']);
    expect(crossPath.props['fill']).toBe('none');
  });

  it('fills the square it is given, so a row\u2019s words never move', async () => {
    const view = await render(<CrossIcon color={INK} size={tokens.icon.size.sm} />);
    const svg = drawn(view.root, 'the cross');

    expect(svg.props['width']).toBe(tokens.icon.size.sm);
    expect(svg.props['height']).toBe(tokens.icon.size.sm);
  });
});
