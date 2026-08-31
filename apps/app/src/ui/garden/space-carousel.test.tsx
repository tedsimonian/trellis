import { fireEvent, render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { ADD_A_SPACE } from '../../garden/copy';
import { gardenSpaceOf } from '../../garden/garden.test-helper';
import { plotScene } from '../../garden/plot';
import type { SpaceCard } from '../../garden/screen';
import { ThemeProvider } from '../../theme';
import { drawn, styleOf, type Drawn } from '../drawn.test-helper';
import { SpaceCarousel } from './space-carousel';

/**
 * The space carousel, proved to mark the current space the way the system does.
 *
 * `garden-scale.html` draws one thumbnail per card and marks the current one by
 * changing that thumbnail's frame from hairline to full-contrast ink. On
 * 2026-08-10 the app drew no thumbnail at all and marked the current card with a
 * short coloured bar above it, which is an element the system never draws. Both
 * halves of that are only visible in the tree the component produced, so this
 * file mounts it.
 *
 * The last card is the second thing only the tree can answer. It draws the way
 * into adding a space, and until the flow behind it existed it was a plain view
 * that looked exactly like a control. Whether it is one is a property of the
 * element rather than of any decision a pure module makes.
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

/** Both palettes, because an ink frame is a contrast claim in each of them. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** One space, as a card, with a real space behind it so the drawing is its own shape. */
function cardOf(id: string, name: string, current: boolean): SpaceCard {
  const space = gardenSpaceOf({
    id,
    name,
    containers: [{ id: `${id}-bed-one` }, { id: `${id}-bed-two` }],
  });
  return {
    spaceId: id,
    name,
    meta: '4 plants',
    current,
    resting: false,
    scene: plotScene({ space, plants: new Map(), asking: new Set() }),
  };
}

const CURRENT = cardOf('current', 'Back beds', true);
const OTHER = cardOf('other', 'Greenhouse', false);

const CARDS: readonly SpaceCard[] = [CURRENT, OTHER];

/**
 * Draws the whole row in one palette.
 *
 * @param scheme - The palette to draw it in.
 * @param onAdd - What the add card does, where a test presses it.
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
 * The card one space is drawn as, found from the name it states.
 *
 * @param name - The name on the card.
 * @returns The control the whole card sits inside.
 * @throws {Error} When the card is not a control, which every space card is.
 */
function cardElementOf(name: string): Drawn {
  let node: Drawn | null = screen.getByText(name);
  while (node !== null && node.props['accessibilityRole'] !== 'button') node = node.parent;
  if (node === null) throw new Error(`The ${name} card is not a control.`);
  return node;
}

/**
 * The drawing at the head of one card.
 *
 * @param name - The name on the card.
 * @returns The frame around the drawing, which is what carries the mark.
 * @throws {Error} When the card drew nothing, which is one of the two findings here.
 */
function thumbnailOf(name: string): Drawn {
  const frame = cardElementOf(name).children[0];
  if (frame === undefined || typeof frame === 'string' || frame.children.length === 0) {
    throw new Error(`The ${name} card drew no thumbnail.`);
  }
  return frame;
}

describe.each(SCHEMES)('the space carousel as it draws itself in %s', (scheme) => {
  it('draws each space on its card, because a place is recognised by its shape', async () => {
    await drawTheRow(scheme);

    for (const card of CARDS) {
      expect(styleOf(thumbnailOf(card.name))).toMatchObject({
        backgroundColor: color('bg.sunken', scheme),
        borderRadius: tokens.radius.sm,
        borderWidth: tokens.border.meaningful,
      });
    }
  });

  it('marks the current space in ink, on the frame it already draws', async () => {
    await drawTheRow(scheme);

    expect(styleOf(thumbnailOf(CURRENT.name))['borderColor']).toBe(color('text.primary', scheme));
    expect(styleOf(thumbnailOf(OTHER.name))['borderColor']).toBe(color('border.hairline', scheme));
  });

  it('adds no element to say which space is current', async () => {
    // The defect of 2026-08-10 in one assertion. The mark is a state on an
    // element the card already draws, so a current card and a quiet one are the
    // same drawing throughout; a bar above the current one would show up here as
    // a card with a child the other has not got.
    await drawTheRow(scheme);

    const shapeOf = (card: SpaceCard): readonly string[] =>
      cardElementOf(card.name).children.map((child) =>
        typeof child === 'string' ? 'text' : child.type,
      );

    expect(shapeOf(CURRENT)).toStrictEqual(shapeOf(OTHER));
  });

  it('draws the card that adds a space dashed, in the box the system gives it', async () => {
    await drawTheRow(scheme);

    const box = drawn(screen.getByText(ADD_A_SPACE).parent?.children[0], 'box on the add card');

    expect(styleOf(box)).toMatchObject({
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
    });
  });

  it('opens the flow when the card that adds a space is pressed', async () => {
    // It was a plain view until the flow behind it existed, and a card that
    // draws a destination it cannot reach is a control that does not behave.
    // Only the tree says which it is, which is why this is a drawn test.
    const opened = vi.fn();
    await drawTheRow(scheme, opened);

    await fireEvent.press(cardElementOf(ADD_A_SPACE));

    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('draws the card that adds a space on one line, never broken mid-phrase', async () => {
    // Walkthrough 5's finding 12. "Add a space" came out as "Add a" over
    // "space", which reads as a control that did not fit rather than as a name
    // that is long. It is a fixed string of known length, so two lines is never
    // right for it, and the drawing beside it says the same in both palettes.
    await drawTheRow(scheme);

    expect(screen.getByText(ADD_A_SPACE).props['numberOfLines']).toBe(1);
  });

  it('gives the words the whole card, because the card spends nothing on padding', async () => {
    // The cause of the wrap above, and the reason it showed here and not in the
    // design system's own row: `.spacecar button` has no padding, so the drawing
    // and the words each take the card's full width. The app spent 8dp a side,
    // which left the words a fifth less room than the card they sit on.
    await drawTheRow(scheme);

    for (const card of CARDS) {
      expect(styleOf(cardElementOf(card.name))['padding']).toBeUndefined();
      expect(styleOf(thumbnailOf(card.name))['width']).toBe(
        styleOf(cardElementOf(card.name))['width'],
      );
    }
  });

  it('still gives a space its own name two lines, because a gardener typed it', async () => {
    // The other half of the same rule. A space name has no length this row can
    // hold it to, so it wraps; the fixed label above it does not.
    await drawTheRow(scheme);

    expect(screen.getByText(CURRENT.name).props['numberOfLines']).toBe(2);
  });

  it('draws the add card even where there is nothing to switch between', async () => {
    // A garden of one space is the space, so the row carries no card for it. The
    // way into the flow is the whole of the row then, and it still has to be
    // there. See `garden/add-entry.ts` for which rungs draw the row at all.
    await drawTheRow(scheme, () => undefined, []);

    expect(screen.getByText(ADD_A_SPACE)).toBeTruthy();
    expect(screen.queryByText(CURRENT.name)).toBeNull();
  });
});

describe.each(SCHEMES)('a card for a bed that is resting, in %s', (scheme) => {
  /** The same card, at rest and not the one being looked at. */
  const RESTING = { ...OTHER, meta: 'Resting', resting: true };

  /** The same card at rest, and the one being looked at. */
  const RESTING_CURRENT = { ...CURRENT, meta: 'Resting', resting: true };

  it('draws the frame dashed, which is the whole of the mark', async () => {
    // `garden-paused-space.html` marks it with a dashed boundary and nothing
    // else: this is here, and it is not part of what is going on. The width is
    // the row's own, so only the style and the colour change.
    await drawTheRow(scheme, () => undefined, [RESTING]);

    expect(styleOf(thumbnailOf(RESTING.name))).toMatchObject({
      borderStyle: 'dashed',
      borderColor: color('border.strong', scheme),
      borderWidth: tokens.border.meaningful,
    });
  });

  it('draws a bed being tended with no dash on it at all', async () => {
    await drawTheRow(scheme);

    expect(styleOf(thumbnailOf(OTHER.name))['borderStyle']).toBeUndefined();
  });

  it('says both things where the resting bed is also the one being looked at', async () => {
    // The dash says the bed is resting and the ink says which card is open, so
    // a card that is both has to carry both marks.
    await drawTheRow(scheme, () => undefined, [RESTING_CURRENT]);

    expect(styleOf(thumbnailOf(RESTING_CURRENT.name))).toMatchObject({
      borderStyle: 'dashed',
      borderColor: color('text.primary', scheme),
    });
  });

  it('lets the name go quiet on a resting card, even the current one', async () => {
    await drawTheRow(scheme, () => undefined, [RESTING_CURRENT]);

    expect(styleOf(screen.getByText(RESTING_CURRENT.name))['color']).toBe(
      color('text.secondary', scheme),
    );
  });
});
