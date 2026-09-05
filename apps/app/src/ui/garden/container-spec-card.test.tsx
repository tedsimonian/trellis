import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { READINESS_MARK_VALUES, type ReadinessMark } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import {
  HAVE_IT,
  HIDE_WHAT_IT_NEEDS,
  NEED_IT,
  NOTHING_CURATED,
  NOT_SAID,
  SHOW_WHAT_IT_NEEDS,
  SPACING,
} from '../../garden/copy';
import { MARK_SHAPE_SIZE } from '../../garden/mark-appearance';
import type { ContainerSpec } from '../../garden/spec';
import { ThemeProvider } from '../../theme';
import { styleOf, type Drawn } from '../drawn.test-helper';
import { ContainerSpecList } from './container-spec-card';

/**
 * The have-or-need mark, proved to draw three different things.
 *
 * `garden/mark-appearance.test.ts` proves the table: three states, three shapes,
 * still three answers once colour is taken away. It cannot prove the card reads
 * that table, and on 2026-08-10 the card did not: `need_it` and `not_said` drew
 * the same pixels, so the one signal the design system bans relying on, colour
 * alone, was the only thing separating two of the three states. A table can be
 * right while the component ignores it, which is why this file mounts the card
 * and reads what came out.
 *
 * So nothing here re-asserts the table. Every assertion is against the rendered
 * tree, in both palettes, and the important one is `drawnShape`: it reads each
 * state exactly as the card drew it and keeps only geometry, which is what a
 * gardener in direct sun or with a red-green deficiency is left with. Three
 * states have to stay three distinct answers after that.
 */

/**
 * The palette the card is drawn in, swapped per test.
 *
 * Hoisted because `vi.mock` is, and mutable because the same tree is drawn twice.
 */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is the platform half: device storage for the gardener's choice and
 * the ambient light sensor for the override. Both are already proved by
 * `theme-choice.test.ts` and `ambient-scheme.test.ts`, and neither has anything
 * to say about a box outline. Replacing that one module is what lets this file
 * draw the card in a palette it names, which is the whole of what it needs from
 * the theme.
 */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a shape-only signal earns its keep in the dark one. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** What each state says beside its shape, which is the mark's second signal. */
const MARK_WORDS: Readonly<Record<ReadinessMark, string>> = {
  have_it: HAVE_IT,
  need_it: NEED_IT,
  not_said: NOT_SAID,
};

/**
 * The host element React Native draws a `View` as.
 *
 * Named here because two of the three states are a `View` with an outline, and
 * the third is not a `View` at all. Telling them apart is half the signal.
 */
const BOX_HOST = 'RCTView';

/** The host element `react-native-svg` draws the tick's canvas as. */
const TICK_HOST = 'Svg';

/** The host element React Native draws a `Text` as, which is the word, not the shape. */
const WORD_HOST = 'RCTText';

/**
 * As much of a drawn style as this test reads.
 *
 * Every other key, `borderColor` first among them, is dropped rather than
 * ignored: this schema is what "with the colour taken out" means, and an
 * allow-list is the only version of that which cannot let a hue back in by
 * accident.
 */
const drawnStyleSchema = z
  .object({
    borderRadius: z.number(),
    borderStyle: z.string(),
    borderWidth: z.number(),
    height: z.number(),
    width: z.number(),
  })
  .partial();

/** The size a shape carries as props rather than as style, which is how SVG does it. */
const drawnSizeSchema = z.object({ height: z.number().optional() });

/** One state of the mark, as drawn, carrying no colour at all. */
interface DrawnShape {
  /** The host element the shape came out as. */
  readonly host: string;
  /** The outline it carries, or null where it carries none. */
  readonly outline: string | null;
  /** How heavy that outline is, or null. */
  readonly weight: number | null;
  /** Its corner, or null. */
  readonly corner: number | null;
  /** The side of the square it is drawn in. */
  readonly side: number | null;
}

/** One plant's card, with nothing behind the disclosure, because the mark is the subject. */
function specFor(mark: ReadinessMark): ContainerSpec {
  return {
    plantingId: `planting-${mark}`,
    cropName: `Crop ${mark}`,
    summary: 'A pot.',
    mark,
    blocks: [],
  };
}

/** The three specs the list is drawn from, one per state, in the catalogue's order. */
const SPECS: readonly ContainerSpec[] = READINESS_MARK_VALUES.map(specFor);

/**
 * How many of those three are not have it, which is what the foot of the list counts.
 */
const OUTSTANDING = SPECS.filter((spec) => spec.mark !== 'have_it').length;

/**
 * Draws the whole list in one palette.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheList(scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <ContainerSpecList onMark={() => undefined} outstanding={OUTSTANDING} specs={SPECS} />
    </ThemeProvider>,
  );
}

/**
 * One state's mark, found the way a screen reader finds it.
 *
 * @param mark - The state to find.
 * @returns The pressable the card drew for it.
 */
function markFor(mark: ReadinessMark): Drawn {
  return screen.getByLabelText(`${specFor(mark).cropName}: ${MARK_WORDS[mark]}`);
}

/**
 * The element the mark drew beside its word.
 *
 * @param mark - The state to read.
 * @returns The shape, whichever host element it came out as.
 * @throws {Error} When the mark drew a word and no shape at all, which would be
 *   the design system's one banned failure rather than a test problem.
 */
function shapeOf(mark: ReadinessMark): Drawn {
  const shape = markFor(mark).children.find(
    (child): child is Drawn => typeof child !== 'string' && child.type !== WORD_HOST,
  );
  if (shape === undefined) {
    throw new Error(`The ${mark} mark drew no shape beside its word.`);
  }
  return shape;
}

/**
 * The shape the mark drew, with every colour taken out of it.
 *
 * @param mark - The state to read.
 * @returns The geometry, and nothing that carries a hue.
 */
function drawnShape(mark: ReadinessMark): DrawnShape {
  const shape = shapeOf(mark);
  const style = drawnStyleSchema.parse(styleOf(shape));
  const size = drawnSizeSchema.parse(shape.props);

  return {
    host: shape.type,
    outline: style.borderStyle ?? null,
    weight: style.borderWidth ?? null,
    corner: style.borderRadius ?? null,
    side: style.height ?? size.height ?? null,
  };
}

/**
 * The outline colour one state was drawn with.
 *
 * @param mark - The state to read.
 * @returns The border colour, which is the thing this file is proving nobody has
 *   to be able to see.
 */
function drawnOutlineColour(mark: ReadinessMark): unknown {
  return styleOf(shapeOf(mark))['borderColor'];
}

/**
 * The colour the word beside the shape was written in.
 *
 * @param mark - The state to read.
 * @returns The ink the card resolved for that state.
 */
function drawnInk(mark: ReadinessMark): unknown {
  return styleOf(screen.getByText(MARK_WORDS[mark]))['color'];
}

describe.each(SCHEMES)('the mark as the card draws it in %s', (scheme) => {
  it('answers the state with a tick, which carries no outline at all', async () => {
    await drawTheList(scheme);

    expect(drawnShape('have_it')).toStrictEqual({
      host: TICK_HOST,
      outline: null,
      weight: null,
      corner: null,
      side: MARK_SHAPE_SIZE,
    });
  });

  it('asks for the state with an empty box', async () => {
    await drawTheList(scheme);

    expect(drawnShape('need_it')).toStrictEqual({
      host: BOX_HOST,
      outline: 'solid',
      weight: tokens.border.meaningful,
      corner: tokens.radius.xs,
      side: MARK_SHAPE_SIZE,
    });
  });

  it('says nobody has answered with the same box, dashed', async () => {
    await drawTheList(scheme);

    expect(drawnShape('not_said')).toStrictEqual({
      host: BOX_HOST,
      outline: 'dashed',
      weight: tokens.border.meaningful,
      corner: tokens.radius.xs,
      side: MARK_SHAPE_SIZE,
    });
  });

  it('leaves three distinct drawings once the colour is taken out', async () => {
    await drawTheList(scheme);

    const drawings = READINESS_MARK_VALUES.map((mark) => JSON.stringify(drawnShape(mark)));

    expect(new Set(drawings).size).toBe(READINESS_MARK_VALUES.length);
  });

  it('separates the two box states by the dash and not by the hue', async () => {
    // The defect of 2026-08-10 in one assertion. Both boxes are drawn in the
    // same ink on purpose, so if the dash ever goes the two states become one
    // and this fails, rather than passing on a colour difference nobody can rely
    // on seeing.
    await drawTheList(scheme);

    expect(drawnOutlineColour('need_it')).toBe(drawnOutlineColour('not_said'));
    expect(drawnShape('need_it').outline).not.toBe(drawnShape('not_said').outline);
  });

  it('draws all three in the same square, so the word beside them never moves', async () => {
    await drawTheList(scheme);

    const sides = READINESS_MARK_VALUES.map((mark) => drawnShape(mark).side);

    expect(sides).toStrictEqual([MARK_SHAPE_SIZE, MARK_SHAPE_SIZE, MARK_SHAPE_SIZE]);
  });

  it('says the same thing again as a word, which is the mark’s second signal', async () => {
    await drawTheList(scheme);

    for (const mark of READINESS_MARK_VALUES) {
      expect(screen.getByText(MARK_WORDS[mark])).toBeTruthy();
    }
  });

  it('writes each state in its own ink, taken from the system rather than chosen', async () => {
    // The colour agrees with the shape rather than carrying the state on its
    // own, so the card must still resolve a different one per state: growth ink
    // for the state that needs nothing further, and two steps down the reading
    // ink for the two that mean "not sorted".
    await drawTheList(scheme);

    expect(drawnInk('have_it')).toBe(color('status.growth.ink', scheme));
    expect(drawnInk('need_it')).toBe(color('text.secondary', scheme));
    expect(drawnInk('not_said')).toBe(color('text.muted', scheme));
  });

  it('tells a screen reader that not said is neither yes nor no', async () => {
    await drawTheList(scheme);

    expect(markFor('have_it').props['accessibilityState']).toMatchObject({ checked: true });
    expect(markFor('need_it').props['accessibilityState']).toMatchObject({ checked: false });
    expect(markFor('not_said').props['accessibilityState']).toMatchObject({ checked: 'mixed' });
  });
});

/**
 * What the plant needs, which is a disclosure that opens in place.
 *
 * The list above draws its three cards with nothing behind the disclosure,
 * because the mark is what those tests are about. This one gives a card
 * something to disclose, so that opening it and shutting it again is a thing
 * the tree can be read for: the label is the whole of the state a gardener
 * sees, and it has to say the other of the two words each time. It draws two of
 * them as well, because a bed holds more than one plant and the control has to
 * stay one control per card to whoever is listening rather than reading.
 *
 * **The label states what it opens rather than asking a why**, since the
 * captain's playtest of 5 September 2026 took the block of citations off the
 * card; `garden/spec.ts` carries the whole of that change.
 */

/**
 * What the one card here keeps behind its disclosure.
 *
 * Both halves are the product's own constants rather than prose typed out here,
 * which is what keeps the fixture a card the app can really draw: this is the
 * spacing block exactly as it reads for a crop whose record publishes no
 * standing spacing.
 */
const BLOCK = {
  heading: SPACING,
  body: NOTHING_CURATED,
} as const;

/** That card, which is the have-it state with a block under it. */
const SPEC_WITH_A_BLOCK: ContainerSpec = {
  plantingId: 'planting-spaced',
  cropName: 'Radish',
  summary: 'A pot.',
  mark: 'have_it',
  blocks: [BLOCK],
};

/** A second card keeping the same thing, because a bed holds more than one plant. */
const SECOND_SPEC_WITH_A_BLOCK: ContainerSpec = {
  plantingId: 'planting-second',
  cropName: 'Lettuce',
  summary: 'A pot.',
  mark: 'have_it',
  blocks: [BLOCK],
};

/**
 * What a screen reader is given in place of one card's disclosure.
 *
 * @param spec - The card the control belongs to.
 * @param open - Whether its blocks are showing.
 * @returns The name the control carries.
 */
function disclosureName(spec: ContainerSpec, open: boolean): string {
  return `${spec.cropName}: ${open ? HIDE_WHAT_IT_NEEDS : SHOW_WHAT_IT_NEEDS}`;
}

/**
 * Draws a list of cards that each keep something behind a disclosure.
 *
 * @param specs - The cards, in the order the list draws them.
 */
async function drawCards(specs: readonly ContainerSpec[]): Promise<void> {
  palette.scheme = 'light';
  await render(
    <ThemeProvider>
      <ContainerSpecList onMark={() => undefined} outstanding={0} specs={specs} />
    </ThemeProvider>,
  );
}

describe('what one card keeps behind its disclosure', () => {
  it('opens on the press and shuts on the next one', async () => {
    await drawCards([SPEC_WITH_A_BLOCK]);

    expect(screen.queryByText(BLOCK.body)).toBeNull();

    await userEvent.press(
      screen.getByRole('button', { name: disclosureName(SPEC_WITH_A_BLOCK, false) }),
    );
    expect(screen.getByText(BLOCK.body)).toBeTruthy();

    await userEvent.press(
      screen.getByRole('button', { name: disclosureName(SPEC_WITH_A_BLOCK, true) }),
    );
    expect(screen.queryByText(BLOCK.body)).toBeNull();
  });

  it('names the plant it belongs to, so a list of cards is a list of controls', async () => {
    // Every card states the same two words, so with nothing else on the control
    // a gardener listening down the list hears one button repeated with nothing
    // saying which plant it opens. The mark beside it has always named its
    // plant; this is that same shape said about the disclosure.
    await drawCards([SPEC_WITH_A_BLOCK, SECOND_SPEC_WITH_A_BLOCK]);

    await userEvent.press(
      screen.getByRole('button', { name: disclosureName(SECOND_SPEC_WITH_A_BLOCK, false) }),
    );

    expect(screen.getAllByText(BLOCK.body)).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: disclosureName(SPEC_WITH_A_BLOCK, false) }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: disclosureName(SECOND_SPEC_WITH_A_BLOCK, true) }),
    ).toBeTruthy();
  });
});
