import { render, screen } from '@testing-library/react-native';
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
 */
async function drawTheRow(scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SpaceCarousel cards={CARDS} onOpen={() => undefined} />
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

  it('draws the card that adds a space dashed, because it is a card and not a control', async () => {
    await drawTheRow(scheme);

    const box = drawn(screen.getByText(ADD_A_SPACE).parent?.children[0], 'box on the add card');

    expect(styleOf(box)).toMatchObject({
      borderColor: color('border.strong', scheme),
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
    });
  });
});
