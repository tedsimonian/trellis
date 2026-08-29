import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { SpacePurpose } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { PURPOSE_ANSWERS } from '../garden/purpose';
import { ThemeProvider } from '../theme';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';
import { PurposeChoices } from './purpose-choices';

/**
 * A marked answer keeps its glyph, and its tick goes to the far end.
 *
 * `garden-plot.html` states it and gives the reason: "on a row that already
 * opens with a glyph, a second glyph before the words would read as two icons
 * arguing". It calls that "the one departure from step 6's marking", where a
 * choice carrying no glyph takes its tick leading instead.
 *
 * It is a drawn test rather than a pure one because it is a claim about a
 * rendered tree and nothing else: how many marks a row carries and which end
 * each one is at. `garden/purpose.test.ts` proves the four answers, their order
 * and their words, and none of that says anything about where a tick sits.
 *
 * This also stands guard over a rule the app once drew the other way round. The
 * tick replaced the glyph until the design system's card-corrections push said
 * plainly what happens to a leading mark on a choice that already has one, and
 * a component quietly reverting to that would take a glyph off four answers
 * with nothing else on the screen changing.
 */

/**
 * The palette the choices are drawn in.
 *
 * Hoisted because `vi.mock` is, and mutable because the same tree is drawn in
 * both palettes: an outline that only reads in one of them is the failure the
 * sunlight measurements exist for.
 */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved off device storage and a light sensor. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because an outline weight and a hue have to survive each. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** The four answers, drawn with one of them standing. */
async function drawWith(chosen: SpacePurpose | null, scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <PurposeChoices chosen={chosen} onChoose={() => undefined} />
    </ThemeProvider>,
  );
}

/** One answer's control, found by the words on it. */
function controlFor(value: SpacePurpose): Drawn {
  const answer = PURPOSE_ANSWERS.find((held) => held.value === value);
  if (answer === undefined) throw new Error(`No answer called ${value}.`);
  return screen.getByRole('button', { name: answer.label });
}

/** The host element each mark comes out as, which is what the walk counts. */
const GLYPH_ELEMENT = 'Svg';
const LABEL_ELEMENT = 'RCTText';

/** What a marked answer that keeps its glyph draws, in order. */
const MARKED_AND_GLYPHED: readonly string[] = ['glyph', 'label', 'glyph'];

/**
 * What one control drew, in the order it drew it.
 *
 * Every glyph is one `Svg` host element and the words are one text element, so
 * the sequence says both how many marks a gardener sees and which side of the
 * words each one fell. The walk stops at a glyph rather than descending into the
 * paths that make it up, because a mark is one mark however many strokes it
 * takes to draw.
 *
 * @param control - The control to read.
 * @returns The marks and the label, in drawing order.
 */
function marksIn(control: Drawn): readonly string[] {
  const marks: string[] = [];
  const walk = (node: Drawn): void => {
    if (node.type === GLYPH_ELEMENT) {
      marks.push('glyph');
      return;
    }
    if (node.type === LABEL_ELEMENT) marks.push('label');
    for (const child of node.children) {
      if (typeof child !== 'string') walk(child);
    }
  };
  walk(control);
  return marks;
}

/** What the subtree of the row holding the words alone reads as. */
const WORDS_ALONE = 'label';

/** Whether this element carries a style of its own. */
function isStyled(node: Drawn): boolean {
  return Object.keys(styleOf(node)).length > 0;
}

/**
 * Every element under this one, outermost first, with the strings left out.
 *
 * @param node - The element to walk.
 * @returns Its descendants, in drawing order.
 */
function elementsUnder(node: Drawn): readonly Drawn[] {
  return node.children
    .filter((child): child is Drawn => typeof child !== 'string')
    .flatMap((child) => [child, ...elementsUnder(child)]);
}

/**
 * The row of one control that the words sit in.
 *
 * It is the outermost styled element drawing the words and neither mark: every
 * ancestor of it holds a glyph as well, and the components between it and the
 * control pass their props on without drawing anything of their own.
 *
 * @param control - The control to read.
 * @returns The style that row came out with.
 * @throws {Error} When the control drew no such row.
 */
function wordsRowOf(control: Drawn): Record<string, unknown> {
  const row = elementsUnder(control).find(
    (node) => isStyled(node) && marksIn(node).join() === WORDS_ALONE,
  );
  return styleOf(drawn(row, 'row the words sit in'));
}

describe.each(SCHEMES)('the four answers in the %s palette', (scheme) => {
  it('carry one glyph each and no tick while none stands', async () => {
    await drawWith(null, scheme);
    for (const { value } of PURPOSE_ANSWERS) {
      expect(marksIn(controlFor(value))).toEqual(['glyph', 'label']);
    }
  });

  it('keep the glyph on the marked one and put its tick after the words', async () => {
    await drawWith('both', scheme);
    // Glyph, then the words, then the tick. Two marks, and the second one comes
    // after the words rather than before them.
    expect(marksIn(controlFor('both'))).toEqual(MARKED_AND_GLYPHED);
  });

  it('give the words the room, which is what puts that tick at the far end', async () => {
    await drawWith('both', scheme);
    // Ordering alone does not put a mark at the far end, and the case above
    // cannot see the difference: something between the words and the tick has to
    // absorb the room the body has left over, and only a child of that body can.
    // It sat one level further down from 24 August 2026, when the words gained
    // the wrapper that holds the working pips, and the tick stood against the
    // words instead, 137 pixels in from where `garden-plot.html` draws it. The
    // frozen picture held the right geometry and the comparison called it a
    // match anyway, so the claim is made here where it can fail.
    expect(wordsRowOf(controlFor('both'))['flexGrow']).toBe(1);
  });

  it('leave the room alone on an answer that does not stand', async () => {
    await drawWith('both', scheme);
    // No tick to push anywhere, so nothing yields. Otherwise a control could
    // pass the case above by growing its words on every drawing, which would
    // move the label of every unmarked answer off the base the card draws it on.
    expect(wordsRowOf(controlFor('food'))['flexGrow']).toBeUndefined();
  });

  it('leave every answer that does not stand exactly as it was', async () => {
    await drawWith('both', scheme);
    for (const { value } of PURPOSE_ANSWERS.filter((held) => held.value !== 'both')) {
      expect(marksIn(controlFor(value))).toEqual(['glyph', 'label']);
    }
  });

  it('give the marked one the heavy outline in the primary fill', async () => {
    await drawWith('food', scheme);
    const marked = styleOf(controlFor('food'));
    // Both signals, because the card forbids colour alone: the weight is what
    // survives in sunlight and the hue is what says which weight it is.
    expect(marked['borderWidth']).toBe(tokens.border.heavy);
    expect(marked['borderColor']).toBe(color('action.primaryFill', scheme));
  });

  it('leave the others on the outline every unmarked choice takes', async () => {
    await drawWith('food', scheme);
    const plain = styleOf(controlFor('flowers'));
    expect(plain['borderWidth']).toBe(tokens.border.meaningful);
    expect(plain['borderColor']).toBe(color('action.outline', scheme));
  });

  it('tells a screen reader which one stands', async () => {
    await drawWith('flowers', scheme);
    expect(controlFor('flowers').props['accessibilityState']).toMatchObject({ selected: true });
    expect(controlFor('food').props['accessibilityState']).toMatchObject({ selected: false });
  });
});
