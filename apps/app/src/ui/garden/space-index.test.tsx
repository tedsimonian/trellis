import { fireEvent, render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import {
  ADD_A_SPACE,
  AT_THE_INDEX,
  FIND_A_SPACE,
  GARDEN_HEADING,
  GROWING_QUIETLY,
  NEEDS_YOU_TODAY,
  NOTHING_BY_THAT_NAME,
  NOTHING_BY_THAT_NAME_SENTENCE,
  RESTING,
} from '../../garden/copy';
import { indexFound, type IndexSearch } from '../../garden/find';
import type { GardenIndex, SpaceRow } from '../../garden/rows';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../../theme';
import { drawn, styleOf, type Drawn } from '../drawn.test-helper';
import { SpaceIndex } from './space-index';

/**
 * The garden index, proved to draw each row rather than to name it.
 *
 * Two of the findings in the design-system audit of 2026-08-10 were on this one
 * screen and neither was reachable from a pure module: the word on the right of
 * an asking row sat on the canvas where the system draws it on a status surface,
 * and a quiet row was set in the same type as an asking one. A rule stated in a
 * stylesheet can only be checked against the tree the component actually
 * produced.
 *
 * A third of them was that a row carried no drawing where the card draws a
 * thumbnail, and that claim went on 3 September 2026 with the drawing itself:
 * the captain's playtest of that day refused the drawn scenes across the whole
 * tab, so a space is words now and what this file reads off one is the shape of
 * a list rather than the frame around a picture.
 *
 * Each of those words sits on a card of its own from 11 September 2026, when
 * the captain's playtest made the Garden tab open on an overview of every space
 * in card format with the card that adds one among them. So what the file reads
 * is the same three pieces on a different shape, and the group headings, the
 * find field and the two status marks are all untouched by the move.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is the platform half, device storage and the light sensor, and
 * both are already proved elsewhere. Replacing it is what lets this file draw
 * the screen in a palette it names.
 */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a status surface is where a weak contrast choice shows. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What the one asking row in this index says, and what the one quiet row says. */
const ASKING_WORD = 'Late';
const QUIET_WORD = 'Next 20 Aug';

/** One row of the index, as `rows.ts` states one. */
function rowOf(id: string, name: string, need: SpaceRow['need'], next: string | null): SpaceRow {
  return {
    spaceId: id,
    name,
    meta: '2 containers',
    need,
    next,
    nextDate: null,
    resting: false,
  };
}

const ASKING = rowOf('asking', 'Back beds', { role: 'late', word: ASKING_WORD }, null);
const QUIET = rowOf('quiet', 'Greenhouse', null, QUIET_WORD);

const INDEX: GardenIndex = {
  asking: [ASKING],
  quiet: [QUIET],
  resting: [],
  summary: null,
  spaces: 2,
};

/**
 * Draws the whole index in one palette.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheIndex(
  scheme: ColorScheme,
  onAdd: () => void = () => undefined,
  index: GardenIndex = INDEX,
  search: IndexSearch | null = null,
  onFind: (typed: string) => void = () => undefined,
): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <SpaceIndex
        index={index}
        onAdd={onAdd}
        onFind={onFind}
        onOpen={() => undefined}
        plantings={0}
        search={search}
      />
    </ThemeProvider>,
  );
}

/**
 * The pressable one space's card is drawn as, found from the name it states.
 *
 * @param row - The space to find.
 * @returns The control the whole card sits inside.
 * @throws {Error} When the card is not a control, which the overview's own rule says it is.
 */
function cardElementOf(row: SpaceRow): Drawn {
  let node: Drawn | null = screen.getByText(row.name);
  while (node !== null && node.props['accessibilityRole'] !== 'button') node = node.parent;
  if (node === null) throw new Error(`The ${row.name} card is not a control.`);
  return node;
}

describe.each(SCHEMES)('the garden index as it draws itself in %s', (scheme) => {
  it('draws each space as the design system’s own card, raised off the canvas', async () => {
    // What a space is on this screen from 11 September 2026: `.card` out of the
    // shared stylesheet, which is a raised surface inside a hairline boundary at
    // `radius.md` with three padding figures rather than one. It was a ruled row
    // at the control height until that day, and the captain's playtest asked for
    // the overview in card format.
    await drawTheIndex(scheme);

    for (const row of [ASKING, QUIET]) {
      expect(styleOf(cardElementOf(row))).toMatchObject({
        backgroundColor: color('bg.raised', scheme),
        borderColor: color('border.hairline', scheme),
        borderRadius: tokens.radius.md,
        borderWidth: tokens.border.hairline,
        paddingBottom: tokens.space.md,
        paddingHorizontal: tokens.space.md,
        paddingTop: tokens.space.sm,
      });
    }
  });

  it('sets an asking row’s word on its own status surface', async () => {
    // The audit's finding 9. A word in status ink on the canvas is a weaker mark
    // than the same word on its surface, and the sunlight results gate the pair
    // rather than the ink alone, so the pill is the form that was measured.
    await drawTheIndex(scheme);

    const pill = drawn(screen.getByText(ASKING_WORD).parent, 'pill around an asking word');

    expect(styleOf(pill)).toMatchObject({
      backgroundColor: color('status.late.surface', scheme),
      borderRadius: tokens.radius.pill,
    });
    expect(styleOf(screen.getByText(ASKING_WORD))).toMatchObject({
      color: color('status.late.ink', scheme),
    });
  });

  it('leaves a quiet row’s word on nothing, because a fine space gets no mark', async () => {
    await drawTheIndex(scheme);

    const word = screen.getByText(QUIET_WORD);

    expect(styleOf(word)).toMatchObject({ color: color('text.muted', scheme) });
    expect(
      styleOf(drawn(word.parent, 'row around a quiet word'))['backgroundColor'],
    ).toBeUndefined();
  });

  it('sets a quiet space’s name lighter than an asking one', async () => {
    await drawTheIndex(scheme);

    const asking = styleOf(screen.getByText(ASKING.name));
    const quiet = styleOf(screen.getByText(QUIET.name));

    expect(asking['color']).toBe(color('text.primary', scheme));
    expect(quiet['color']).toBe(color('text.secondary', scheme));
    expect(quiet['fontWeight']).not.toBe(asking['fontWeight']);
  });

  it('holds a row’s line under its name to one line, however much it has to say', async () => {
    // `garden-scale.html` draws every row of its own index at one line, and a
    // row that takes a second pushes every row below it down the screen: an
    // allotment with its eleven crops spelled out took this one from about 68dp
    // to about 130dp. What the line says is capped in `rows.ts`; this is the
    // floor under it, because a container a gardener named themselves has no
    // length that cap can hold it to.
    await drawTheIndex(scheme);

    // Both rows say the same thing here, so this asserts the guard on each of them.
    const lines = screen.getAllByText(ASKING.meta);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(line.props['numberOfLines']).toBe(1);
  });

  it('rules off each group, so a heading reads as a division and not as a row', async () => {
    await drawTheIndex(scheme);

    for (const heading of [NEEDS_YOU_TODAY, GROWING_QUIETLY]) {
      const rule = drawn(
        screen.getByText(heading).parent?.children.at(-1),
        'rule beside a heading',
      );

      expect(styleOf(rule)).toMatchObject({
        backgroundColor: color('border.hairline', scheme),
        height: tokens.border.hairline,
      });
    }
  });
});

describe('the title over the garden index', () => {
  it('takes the step the system gives a screen title, in the bundled serif', async () => {
    await drawTheIndex('light');

    // `displayMedium`, which the token document states for a screen title on a
    // narrative surface and which every garden card draws `.appbar .title` in.
    expect(styleOf(screen.getByText(GARDEN_HEADING))).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayMedium.size,
      lineHeight: tokens.type.scale.displayMedium.lineHeight,
    });
  });
});

describe('the way in to adding a space', () => {
  it('is drawn on the index, because the row that used to carry it is not', async () => {
    // Every garden of two spaces or more opens on this screen and draws no row
    // under a space at all, so until 22 August 2026 the only add card in the app
    // was unreachable from the count the tab stopped opening on a space, and the
    // garden froze at whatever size it had reached. `garden/screen.test.ts`
    // holds the other half: that the tab always draws one of the two shapes.
    await drawTheIndex('light');

    expect(screen.getByRole('button', { name: ADD_A_SPACE })).toBeTruthy();
  });

  it('is a card among the cards, marked as an offer rather than a bed', async () => {
    // The captain asked for the add card in among the space cards, so the one
    // thing separating it from a bed is how it is drawn: a dashed boundary on
    // the canvas where a space is a solid hairline on a raised surface. That is
    // the mark this product already spends on a box that is an offer.
    await drawTheIndex('light');

    let node: Drawn | null = screen.getByText(ADD_A_SPACE);
    while (node !== null && node.props['accessibilityRole'] !== 'button') node = node.parent;

    expect(styleOf(drawn(node, 'card that adds a space'))).toMatchObject({
      backgroundColor: color('bg.canvas', 'light'),
      borderColor: color('border.strong', 'light'),
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
    });
  });

  it('opens the flow that adds one', async () => {
    let opened = 0;
    await drawTheIndex('light', () => {
      opened += 1;
    });

    await fireEvent.press(screen.getByRole('button', { name: ADD_A_SPACE }));

    expect(opened).toBe(1);
  });
});

describe('the pill at the right of the index bar', () => {
  it('names the surface without offering to leave it', async () => {
    // The index is the top of the garden ladder, so the pill states where the
    // gardener is rather than where they could go. `garden-scale.html` draws it
    // as a span and not a button for exactly that reason.
    await drawTheIndex('light');

    expect(screen.getByText(AT_THE_INDEX)).toBeTruthy();
    expect(screen.queryByRole('button', { name: AT_THE_INDEX })).toBeNull();
  });
});

describe.each(SCHEMES)('the beds at rest on the index, in %s', (scheme) => {
  /** One row for a bed that is resting, which is a group of its own. */
  const RESTED = { ...rowOf('rested', 'Front beds', null, null), resting: true };

  /** The same index with a resting bed under the other two groups. */
  const WITH_A_RESTED_BED: GardenIndex = { ...INDEX, resting: [RESTED] };

  it('draws them last, under everything the garden is still being asked about', async () => {
    await drawTheIndex(scheme, () => undefined, WITH_A_RESTED_BED);

    expect(screen.getByText(RESTING)).toBeTruthy();
    expect(screen.getByText(RESTED.name)).toBeTruthy();
  });

  it('draws no such heading at all where no bed is resting', async () => {
    await drawTheIndex(scheme);

    expect(screen.queryByText(RESTING)).toBeNull();
  });

  it('carries the whole mark on the heading, now the row has no drawing', async () => {
    // The dash was on the thumbnail at the head of the row until 3 September
    // 2026, and it went with the drawing. What is left is the group's own
    // heading, which `garden-paused-space.html` already says is what stops a
    // resting bed reading as the quietest of the quiet ones: the row itself is
    // drawn exactly as a quiet row is, name and all.
    await drawTheIndex(scheme, () => undefined, WITH_A_RESTED_BED);

    expect(styleOf(screen.getByText(RESTED.name))).toStrictEqual(
      styleOf(screen.getByText(QUIET.name)),
    );
  });
});

describe('the field that finds one bed', () => {
  /** The field, built by the module that decides it rather than typed out here. */
  function fieldFor(typed: string): { index: GardenIndex; search: IndexSearch | null } {
    return indexFound('largeIndex', INDEX, typed);
  }

  it('is drawn where the rung has one', async () => {
    const { index, search } = fieldFor('');
    await drawTheIndex('light', () => undefined, index, search);

    expect(screen.getByLabelText(FIND_A_SPACE)).toBeTruthy();
    // Every row, because nothing has been typed yet.
    expect(screen.getByText(ASKING.name)).toBeTruthy();
    expect(screen.getByText(QUIET.name)).toBeTruthy();
  });

  it('is not drawn on a rung that has none', async () => {
    await drawTheIndex('light');

    expect(screen.queryByLabelText(FIND_A_SPACE)).toBeNull();
  });

  it('hands what is typed straight back out, and draws the rows it left', async () => {
    const typed = vi.fn();
    const { index, search } = fieldFor('green');
    await drawTheIndex('light', () => undefined, index, search, typed);

    // The one row that answers, and not the one that does not.
    expect(screen.getByText(QUIET.name)).toBeTruthy();
    expect(screen.queryByText(ASKING.name)).toBeNull();

    await fireEvent.changeText(screen.getByLabelText(FIND_A_SPACE), 'back');
    expect(typed).toHaveBeenCalledWith('back');
  });

  it('says nothing is called that, and keeps the field to type again in', async () => {
    const { index, search } = fieldFor('orchard');
    await drawTheIndex('light', () => undefined, index, search);

    expect(screen.getByText(NOTHING_BY_THAT_NAME)).toBeTruthy();
    expect(screen.getByText(NOTHING_BY_THAT_NAME_SENTENCE)).toBeTruthy();
    // The way out is the field itself, so the state carries no control of its
    // own, and the one control this screen always has is still under it.
    expect(screen.getByLabelText(FIND_A_SPACE)).toBeTruthy();
    expect(screen.getByText(ADD_A_SPACE)).toBeTruthy();
  });
});
