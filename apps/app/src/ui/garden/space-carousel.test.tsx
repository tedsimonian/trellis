import { fireEvent, render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ADD_A_SPACE } from '../../garden/copy';
import type { SpaceCard } from '../../garden/screen';
import { ThemeProvider } from '../../theme';
import { styleOf, type Drawn } from '../drawn.test-helper';
import { SpaceCarousel } from './space-carousel';

/**
 * The space switcher, proved to mark the current space the way the system does.
 *
 * Each space was a drawn card with a count under it until 3 September 2026, and
 * this file read the mark off the thumbnail at the head of that card. The
 * captain's playtest of that day refused the drawings across the whole tab, so
 * what is left is one control per space and the mark is on the control's own
 * boundary: hairline where the bed is one to switch to, full-contrast ink on the
 * one that is open. On 2026-08-10 the app marked the current card with a short
 * coloured bar instead, which is an element the system never draws, and that is
 * only visible in the tree the component produced.
 *
 * The last control is the second thing only the tree can answer. It draws the
 * way into adding a space, and until the flow behind it existed it was a plain
 * view that looked exactly like a control. Whether it is one is a property of
 * the element rather than of any decision a pure module makes.
 */

/** The palette the row is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the row in a named palette.
 */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because an ink boundary is a contrast claim in each of them. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** One space, as the control that opens it. */
function cardOf(id: string, name: string, current: boolean): SpaceCard {
  return { spaceId: id, name, current, resting: false };
}

const CURRENT = cardOf('current', 'Back beds', true);
const OTHER = cardOf('other', 'Greenhouse', false);

const CARDS: readonly SpaceCard[] = [CURRENT, OTHER];

/**
 * Draws the whole row in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @param onAdd - What the add control does, where a test presses it.
 * @param cards - The spaces to draw, which is every one of them unless a test
 *        is about the row with none.
 */
async function drawTheRow(
  scheme: ColorScheme,
  onAdd: () => void = () => undefined,
  cards: readonly SpaceCard[] = CARDS,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SpaceCarousel cards={cards} onAdd={onAdd} onOpen={() => undefined} />
    </ThemeProvider>,
  );
}

/**
 * The control one space is drawn as, found from the name it states.
 *
 * @param name - The name on the control.
 * @returns The control the whole pill sits inside.
 * @throws {Error} When the pill is not a control, which every one of them is.
 */
function cardElementOf(name: string): Drawn {
  let node: Drawn | null = screen.getByText(name);
  while (node !== null && node.props['accessibilityRole'] !== 'button') node = node.parent;
  if (node === null) throw new Error(`The ${name} control is not a control.`);
  return node;
}

describe.each(SCHEMES)('the space switcher as it draws itself in %s', (scheme) => {
  it('draws one control per space, in the pill this product already draws', async () => {
    await drawTheRow(scheme);

    for (const card of CARDS) {
      expect(styleOf(cardElementOf(card.name))).toMatchObject({
        backgroundColor: color('bg.sunken', scheme),
        borderRadius: tokens.radius.pill,
        borderWidth: tokens.border.meaningful,
        // At the touch floor rather than at the label chip's own height,
        // because every one of these is a control and there is no drawing here
        // for a shorter one to keep in step with.
        minHeight: tokens.touch.min,
      });
    }
  });

  it('marks the current space in ink, on the boundary it already draws', async () => {
    await drawTheRow(scheme);

    expect(styleOf(cardElementOf(CURRENT.name))['borderColor']).toBe(color('text.primary', scheme));
    expect(styleOf(cardElementOf(OTHER.name))['borderColor']).toBe(
      color('border.hairline', scheme),
    );
  });

  it('takes the words with it, so the mark is read twice on one control', async () => {
    await drawTheRow(scheme);

    expect(styleOf(screen.getByText(CURRENT.name))['color']).toBe(color('text.primary', scheme));
    expect(styleOf(screen.getByText(OTHER.name))['color']).toBe(color('text.secondary', scheme));
  });

  it('adds no element to say which space is current, and announces it instead', async () => {
    // The defect of 2026-08-10 in one assertion. The mark is a state on an
    // element the control already draws, so a current one and a quiet one are
    // the same drawing throughout; a bar above the current one would show up
    // here as a control with a child the other has not got. What a mark drawn in
    // ink cannot carry on its own is said rather than drawn.
    await drawTheRow(scheme);

    const shapeOf = (card: SpaceCard): readonly string[] =>
      cardElementOf(card.name).children.map((child) =>
        typeof child === 'string' ? 'text' : child.type,
      );

    expect(shapeOf(CURRENT)).toStrictEqual(shapeOf(OTHER));
    expect(screen.getByRole('button', { name: CURRENT.name, selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: OTHER.name, selected: false })).toBeTruthy();
  });

  it('tells the control that adds a space apart by its glyph and never by a dash', async () => {
    // The design system draws that control as a dashed box with the plus inside
    // it and the words underneath, and the box was the drawing this row no
    // longer holds. The dash is spent on a resting bed one control over, so what
    // is left to tell this one apart is the glyph.
    await drawTheRow(scheme);

    expect(styleOf(cardElementOf(ADD_A_SPACE))['borderStyle']).toBeUndefined();
    expect(cardElementOf(ADD_A_SPACE).children).toHaveLength(2);
    expect(cardElementOf(CURRENT.name).children).toHaveLength(1);
  });

  it('opens the flow when the control that adds a space is pressed', async () => {
    // It was a plain view until the flow behind it existed, and a control that
    // draws a destination it cannot reach is a control that does not behave.
    // Only the tree says which it is, which is why this is a drawn test.
    const opened = vi.fn();
    await drawTheRow(scheme, opened);

    await fireEvent.press(cardElementOf(ADD_A_SPACE));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('draws the control that adds a space on one line, never broken mid-phrase', async () => {
    // Walkthrough 5's finding 12. "Add a space" came out as "Add a" over
    // "space", which reads as a control that did not fit rather than as a name
    // that is long. It is a fixed string of known length, so two lines is never
    // right for it, and the drawing beside it says the same in both palettes.
    await drawTheRow(scheme);

    expect(screen.getByText(ADD_A_SPACE).props['numberOfLines']).toBe(1);
  });

  it('gives a space its own name one line as well, because the row scrolls', async () => {
    // A name had two lines while it sat under a card of a fixed drawn width,
    // which is a constraint that went with the drawing on 3 September 2026. A
    // control sized to its own words has no reason to wrap, and where three
    // names are long the row scrolls rather than growing taller.
    await drawTheRow(scheme);

    expect(screen.getByText(CURRENT.name).props['numberOfLines']).toBe(1);
  });

  it('draws the add control even where there is nothing to switch between', async () => {
    // A garden of one space is the space, so the row carries no control for it.
    // The way into the flow is the whole of the row then, and it still has to be
    // there. See `garden/add-entry.ts` for which rungs draw the row at all.
    await drawTheRow(scheme, () => undefined, []);

    expect(screen.getByText(ADD_A_SPACE)).toBeTruthy();
    expect(screen.queryByText(CURRENT.name)).toBeNull();
  });
});

describe.each(SCHEMES)('a control for a bed that is resting, in %s', (scheme) => {
  /** The same bed, at rest and not the one being looked at. */
  const RESTING = { ...OTHER, resting: true };

  /** The same bed at rest, and the one being looked at. */
  const RESTING_CURRENT = { ...CURRENT, resting: true };

  it('draws the boundary dashed, which is the whole of the mark', async () => {
    // `garden-paused-space.html` marks it with a dashed boundary and nothing
    // else: this is here, and it is not part of what is going on. The width is
    // the row's own, so only the style and the colour change.
    await drawTheRow(scheme, () => undefined, [RESTING]);

    expect(styleOf(cardElementOf(RESTING.name))).toMatchObject({
      borderStyle: 'dashed',
      borderColor: color('border.strong', scheme),
      borderWidth: tokens.border.meaningful,
    });
  });

  it('draws a bed being tended with no dash on it at all', async () => {
    await drawTheRow(scheme);

    expect(styleOf(cardElementOf(OTHER.name))['borderStyle']).toBeUndefined();
  });

  it('says both things where the resting bed is also the one being looked at', async () => {
    // The dash says the bed is resting and the ink says which one is open, so a
    // control that is both has to carry both marks.
    await drawTheRow(scheme, () => undefined, [RESTING_CURRENT]);

    expect(styleOf(cardElementOf(RESTING_CURRENT.name))).toMatchObject({
      borderStyle: 'dashed',
      borderColor: color('text.primary', scheme),
    });
  });

  it('lets the name go quiet on a resting bed, even the current one', async () => {
    await drawTheRow(scheme, () => undefined, [RESTING_CURRENT]);

    expect(styleOf(screen.getByText(RESTING_CURRENT.name))['color']).toBe(
      color('text.secondary', scheme),
    );
  });
});
