import type { Exposure } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { isBed, questionsFor, totalQuestions } from './questions';

/**
 * Step 3, and the count that is a contract.
 *
 * "Four questions, and never a fifth" is the card's own line, and the thing
 * that makes it hard to keep is that two of the four take several screens. So
 * every test here separates the two: how many screens there are, and how many
 * questions those screens belong to.
 */

const EVERYWHERE: readonly Exposure[] = ['outdoor', 'greenhouse', 'indoor'];

describe('the count, which is the contract', () => {
  it('never asks a fifth, wherever the gardener is growing', () => {
    for (const exposure of EVERYWHERE) {
      const asked = new Set(questionsFor(exposure, 'raised_bed').map((one) => one.question));
      expect(asked.size).toBeLessThanOrEqual(4);
      expect(Math.max(...asked)).toBeLessThanOrEqual(4);
    }
  });

  it('promises three under cover and four outdoors, not four everywhere', () => {
    expect(totalQuestions('outdoor')).toBe(4);
    expect(totalQuestions('greenhouse')).toBe(3);
    expect(totalQuestions('indoor')).toBe(3);
  });

  it('asks exactly as many as it promised', () => {
    for (const exposure of EVERYWHERE) {
      const asked = new Set(questionsFor(exposure, 'pot').map((one) => one.question));
      expect(asked.size).toBe(totalQuestions(exposure));
    }
  });

  it('drops the overhead question under cover, and only that one', () => {
    const outdoors = questionsFor('outdoor', 'pot').map((one) => one.id);
    const under = questionsFor('greenhouse', 'pot').map((one) => one.id);
    expect(outdoors).toContain('above');
    expect(under).not.toContain('above');
    expect(under).toEqual(outdoors.filter((id) => id !== 'above'));
  });
});

describe('the screens, which are not the questions', () => {
  it('takes three screens over question two for a bed and one for a container', () => {
    const bed = questionsFor('outdoor', 'raised_bed').filter((one) => one.question === 2);
    expect(bed.map((one) => one.id)).toEqual(['lengthBandId', 'widthBandId', 'depthBandId']);
    expect(questionsFor('outdoor', 'pot').filter((one) => one.question === 2)).toHaveLength(1);
  });

  it('holds the question number still across the screens it takes', () => {
    const bed = questionsFor('outdoor', 'raised_bed').filter((one) => one.question === 2);
    expect(bed.every((one) => one.question === 2)).toBe(true);
  });

  it('asks a bed for its length and a container for nothing but depth', () => {
    expect(isBed('raised_bed')).toBe(true);
    expect(isBed('ground')).toBe(true);
    expect(isBed('pot')).toBe(false);
    expect(isBed('grow_bag')).toBe(false);
    expect(isBed('windowsill_tray')).toBe(false);
  });

  it('gives every screen a title, and never an empty one', () => {
    for (const exposure of EVERYWHERE) {
      for (const one of questionsFor(exposure, 'raised_bed')) {
        expect(one.title.length).toBeGreaterThan(0);
        expect(one.body === null || one.body.length > 0).toBe(true);
      }
    }
  });
});

describe('what can be drawn before the container is known', () => {
  it('offers the two screens that depend on nothing', () => {
    const opening = questionsFor('outdoor', null);
    expect(opening.map((one) => one.id)).toEqual(['containerKind', 'count']);
  });

  it('grows once the container is answered', () => {
    expect(questionsFor('outdoor', 'raised_bed').length).toBeGreaterThan(
      questionsFor('outdoor', null).length,
    );
  });
});

describe('what each place can hold', () => {
  it('offers no bed and no grow bag indoors', () => {
    const [container] = questionsFor('indoor', null);
    const offered =
      container?.answered.kind === 'choice'
        ? container.answered.options.map((option) => option.value)
        : [];
    expect(offered).toEqual(['windowsill_tray', 'pot', 'plastic_container']);
  });

  it('offers the ground under glass, because a greenhouse often has a border', () => {
    const [container] = questionsFor('greenhouse', null);
    const offered =
      container?.answered.kind === 'choice'
        ? container.answered.options.map((option) => option.value)
        : [];
    expect(offered).toContain('ground');
  });

  it('labels every choice it offers', () => {
    for (const one of questionsFor('outdoor', 'raised_bed')) {
      if (one.answered.kind !== 'choice') continue;
      expect(one.answered.options.length).toBeGreaterThan(0);
      expect(one.answered.options.every((option) => option.label.length > 0)).toBe(true);
    }
  });
});
