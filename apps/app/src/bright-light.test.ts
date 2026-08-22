import { describe, expect, it } from 'vitest';

import {
  brightLightFrom,
  nextBrightLight,
  BRIGHT_LIGHT_VALUES,
  DEFAULT_BRIGHT_LIGHT,
} from './bright-light';

/**
 * What the gardener said should happen when the sun is on the screen.
 *
 * The whole of `foundations-dark-theme.html`'s row, in the pure half: two
 * answers, one press between them, and the rule running for a gardener who has
 * said nothing. What the answer then gates is in `ambient-scheme.test.ts`, and
 * where it is kept is in `use-theme.ts`.
 */

describe('what a gardener who has said nothing gets', () => {
  it('is the rule running, because the row exists to turn something off', () => {
    // The card draws the row at this answer and states it as the behaviour a
    // gardener already has.
    expect(DEFAULT_BRIGHT_LIGHT).toBe('switches_to_light');
    expect(brightLightFrom(null)).toBe(DEFAULT_BRIGHT_LIGHT);
  });

  it('is what a stored value this build cannot read falls back to', () => {
    // A malformed value can only come from a hand-edited store or a shape this
    // version no longer speaks, so it is discarded rather than repaired.
    expect(brightLightFrom('')).toBe(DEFAULT_BRIGHT_LIGHT);
    expect(brightLightFrom('dims_the_screen')).toBe(DEFAULT_BRIGHT_LIGHT);
  });
});

describe('a stored answer', () => {
  it('comes back as itself, for each of the two', () => {
    for (const answer of BRIGHT_LIGHT_VALUES) {
      expect(brightLightFrom(answer)).toBe(answer);
    }
  });
});

describe('what one press does', () => {
  it('moves the row to the other answer, which is the whole choice', () => {
    expect(nextBrightLight('switches_to_light')).toBe('keeps_your_theme');
    expect(nextBrightLight('keeps_your_theme')).toBe('switches_to_light');
  });

  it('reaches every answer and comes back to where it started', () => {
    // Written as a walk around the vocabulary rather than a comparison of two
    // values, so a third answer the design system ever writes joins the walk
    // instead of turning the row into a chain.
    // Pressed until it repeats itself, which is the claim rather than a count:
    // where it stops says whether the walk is a ring or a lasso.
    let answer = DEFAULT_BRIGHT_LIGHT;
    const seen = new Set<string>();
    while (!seen.has(answer)) {
      seen.add(answer);
      answer = nextBrightLight(answer);
    }

    expect(seen).toStrictEqual(new Set(BRIGHT_LIGHT_VALUES));
    expect(answer).toBe(DEFAULT_BRIGHT_LIGHT);
  });
});
