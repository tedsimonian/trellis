import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { READINESS_MARK_VALUES, type ReadinessMark } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { MARK_LABEL_ROLE, MARK_SHAPE, MARK_SHAPE_SIZE, markBoxStyle } from './mark-appearance';

/**
 * The have-or-need mark, proved to draw three different things.
 *
 * The container spec card bans one failure by name: colour alone. Before this
 * suite existed the card drew the word and nothing else, so "Need it" and "Not
 * said" were the same pixels and the one state that did differ differed only in
 * hue. The assertions below are written so that neither can come back.
 *
 * The important one is `withoutColour`. It resolves each state exactly as the
 * card draws it and then deletes every colour from the result, which is what a
 * gardener in direct sun or with a red-green deficiency is left with. Three
 * states have to stay three distinct answers after that, in both palettes.
 */

/** Both palettes, because a shape-only signal earns its keep in the dark one. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/**
 * One state as it is drawn, with every colour taken out of it.
 *
 * @param mark - The state being drawn.
 * @param scheme - The palette it is drawn in.
 * @returns The shape and its geometry, and nothing that carries a hue.
 */
function withoutColour(mark: ReadinessMark, scheme: ColorScheme): string {
  const shape = MARK_SHAPE[mark];
  if (shape === 'tick') return JSON.stringify({ shape });
  const { borderRadius, borderStyle, borderWidth, height, width } = markBoxStyle(shape, scheme);
  return JSON.stringify({ shape, borderRadius, borderStyle, borderWidth, height, width });
}

describe('the mark draws a shape and not only a colour', () => {
  it('gives every state its own shape', () => {
    const shapes = READINESS_MARK_VALUES.map((mark) => MARK_SHAPE[mark]);
    expect(new Set(shapes).size).toBe(READINESS_MARK_VALUES.length);
  });

  it.each(SCHEMES)('leaves three distinct drawings in %s once colour is removed', (scheme) => {
    const drawings = READINESS_MARK_VALUES.map((mark) => withoutColour(mark, scheme));
    expect(new Set(drawings).size).toBe(READINESS_MARK_VALUES.length);
  });

  it.each(SCHEMES)(
    'separates need it from not said by the dash and not the hue in %s',
    (scheme) => {
      const need = markBoxStyle(MARK_SHAPE.need_it, scheme);
      const notSaid = markBoxStyle(MARK_SHAPE.not_said, scheme);
      expect(need.borderStyle).toBe('solid');
      expect(notSaid.borderStyle).toBe('dashed');
      expect(need.borderColor).toBe(notSaid.borderColor);
    },
  );

  it('answers the state with a tick, which carries no box at all', () => {
    expect(MARK_SHAPE.have_it).toBe('tick');
  });
});

describe('the mark draws the card', () => {
  it.each(SCHEMES)('outlines the box the way the card does in %s', (scheme) => {
    const box = markBoxStyle('box', scheme);
    expect(box).toStrictEqual({
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.xs,
      borderStyle: 'solid',
      borderWidth: tokens.border.meaningful,
      height: MARK_SHAPE_SIZE,
      width: MARK_SHAPE_SIZE,
    });
  });

  it('draws the box and the tick in the same square, so the word never moves', () => {
    expect(MARK_SHAPE_SIZE).toBe(tokens.icon.size.sm);
    expect(markBoxStyle('dashedBox', 'light').width).toBe(MARK_SHAPE_SIZE);
  });
});

describe('the word agrees with the shape', () => {
  it('writes the answered state in growth ink and the other two down the reading ink', () => {
    expect(MARK_LABEL_ROLE).toStrictEqual({
      have_it: 'status.growth.ink',
      need_it: 'text.secondary',
      not_said: 'text.muted',
    });
  });

  it.each(SCHEMES)('resolves to three different colours in %s', (scheme) => {
    const inks = READINESS_MARK_VALUES.map((mark) => color(MARK_LABEL_ROLE[mark], scheme));
    expect(new Set(inks).size).toBe(READINESS_MARK_VALUES.length);
  });
});
