import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';

import {
  CONDITION_INK,
  CONDITION_MARK_GAP,
  CONDITION_SHAPE,
  CONDITION_SHAPE_SIZE,
  CONDITION_SHAPE_TO_WORD_GAP,
  conditionBoxStyle,
} from './condition-appearance';
import { CONDITION_MARKS, type ConditionMark } from './conditions';

/**
 * The condition mark, proved to draw three different things.
 *
 * `garden/mark-appearance.test.ts` is this file one tab over and it is written
 * the same way, because it answers the same question about the same three
 * states. The one that matters is `withoutColour`: it resolves each mark exactly
 * as a card draws it and then deletes every colour, which is what a gardener in
 * direct sun or with a red-green deficiency is left with. Three marks have to
 * stay three distinct answers after that, in both palettes.
 *
 * The captain asked for the shape by name on 11 September 2026: "show a
 * checkmark, and a x mark based on which conditions your garden and environment
 * meet with the plant. So at a glance the user knows what is missing and what
 * works." A glance is the word that makes colour alone insufficient.
 */

/** Both palettes, because a shape-only signal earns its keep in the dark one. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/**
 * One mark as it is drawn, with every colour taken out of it.
 *
 * @param mark - The answer being drawn.
 * @param scheme - The palette it is drawn in.
 * @returns The shape and its geometry, and nothing that carries a hue.
 */
function withoutColour(mark: ConditionMark, scheme: ColorScheme): string {
  const shape = CONDITION_SHAPE[mark];
  if (shape !== 'dashedBox') return JSON.stringify({ shape });
  const { borderRadius, borderStyle, borderWidth, height, width } = conditionBoxStyle(scheme);
  return JSON.stringify({ shape, borderRadius, borderStyle, borderWidth, height, width });
}

describe('the mark draws a shape and not only a colour', () => {
  it('gives every mark its own shape', () => {
    const shapes = CONDITION_MARKS.map((mark) => CONDITION_SHAPE[mark]);
    expect(new Set(shapes).size).toBe(CONDITION_MARKS.length);
  });

  it.each(SCHEMES)('leaves three distinct drawings in %s once colour is removed', (scheme) => {
    const drawings = CONDITION_MARKS.map((mark) => withoutColour(mark, scheme));
    expect(new Set(drawings).size).toBe(CONDITION_MARKS.length);
  });

  it('answers met with a tick and unmet with a cross, which is what was asked for', () => {
    // A cross rather than an absent tick. A row drawn with nothing in it says
    // the product forgot rather than that the garden fails, and the whole of
    // what this view promises is that a gardener knows at a glance which it is.
    expect(CONDITION_SHAPE.met).toBe('tick');
    expect(CONDITION_SHAPE.unmet).toBe('cross');
    expect(CONDITION_SHAPE.not_said).toBe('dashedBox');
  });
});

describe('the word agrees with the shape', () => {
  it('codes met and unmet in the card’s own status hues, and the unanswered row down the reading ink', () => {
    expect(CONDITION_INK).toStrictEqual({
      met: 'status.growth.ink',
      unmet: 'status.late.ink',
      not_said: 'text.muted',
    });
  });

  it.each(SCHEMES)('resolves to three different colours in %s', (scheme) => {
    const inks = CONDITION_MARKS.map((mark) => color(CONDITION_INK[mark], scheme));
    expect(new Set(inks).size).toBe(CONDITION_MARKS.length);
  });
});

describe('the geometry a card spends on a mark', () => {
  it.each(SCHEMES)('outlines the unanswered row as a dashed square in %s', (scheme) => {
    expect(conditionBoxStyle(scheme)).toStrictEqual({
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.xs,
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
      height: CONDITION_SHAPE_SIZE,
      width: CONDITION_SHAPE_SIZE,
    });
  });

  it('draws every shape in one square, so a row’s words never move when its answer changes', () => {
    expect(CONDITION_SHAPE_SIZE).toBe(tokens.icon.size.sm);
    expect(conditionBoxStyle('light').width).toBe(CONDITION_SHAPE_SIZE);
    expect(conditionBoxStyle('light').height).toBe(CONDITION_SHAPE_SIZE);
  });

  it('holds a mark together more tightly than it holds two marks apart', () => {
    // The shape and its word are one answer, and two answers beside each other
    // are two. The grid's own arithmetic spends both figures, so they are read
    // here rather than written into the drawing.
    expect(CONDITION_SHAPE_TO_WORD_GAP).toBeLessThan(CONDITION_MARK_GAP);
    expect(CONDITION_MARK_GAP).toBe(tokens.space.sm);
  });
});
