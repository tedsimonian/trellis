import { describe, expect, it } from 'vitest';

import {
  ABOVE_ANSWERS,
  ASPECT_ANSWERS,
  ASSUMED_SUN_HOURS,
  BESIDE_ANSWERS,
  NO_ANSWERS,
  aspectDegreesFrom,
  shadeLevelFrom,
  type AboveAnswer,
} from './answers';

/**
 * What two spoken answers turn into.
 *
 * Both of these are places where the product could quietly invent an
 * observation, so both are tested from the direction of what they refuse to
 * say rather than only what they do.
 */

describe('nothing said yet', () => {
  it('holds every answer at null, so no default is standing in for one', () => {
    for (const [name, value] of Object.entries(NO_ANSWERS)) {
      if (name === 'picks') continue;
      expect(value).toBeNull();
    }
    expect(NO_ANSWERS.picks).toEqual([]);
  });
});

describe('how shaded the space is', () => {
  it('takes the heavier of the two, rather than adding them', () => {
    // A bed under a roof is heavily shaded whatever stands next to it.
    expect(shadeLevelFrom('open', 'roof')).toBe('heavy');
    expect(shadeLevelFrom('two_or_more', 'roof')).toBe('heavy');
    // And a bed hemmed in on two sides is partly shaded under an open sky.
    expect(shadeLevelFrom('two_or_more', 'open_sky')).toBe('partial');
  });

  it('reads only what is beside it where nothing was asked overhead', () => {
    for (const beside of BESIDE_ANSWERS) {
      expect(shadeLevelFrom(beside, null)).toBe(shadeLevelFrom(beside, 'open_sky'));
    }
  });

  it('treats not sure as open, because sun corrects itself from what grows', () => {
    expect(shadeLevelFrom('not_sure', null)).toBe('none');
    expect(shadeLevelFrom('open', null)).toBe('none');
  });

  it('answers every pair of answers with a value on the ladder', () => {
    const ladder = ['none', 'light', 'partial', 'heavy'];
    const overhead: readonly (AboveAnswer | null)[] = [...ABOVE_ANSWERS, null];
    for (const beside of BESIDE_ANSWERS) {
      for (const above of overhead) {
        expect(ladder).toContain(shadeLevelFrom(beside, above));
      }
    }
  });

  it('puts a roof above a tree, because one removes the sky and one filters it', () => {
    expect(shadeLevelFrom('open', 'roof')).toBe('heavy');
    expect(shadeLevelFrom('open', 'tree')).toBe('partial');
    expect(shadeLevelFrom('open', 'one_end')).toBe('light');
  });
});

describe('which way it faces', () => {
  it('writes no bearing where the gardener said they did not know', () => {
    expect(aspectDegreesFrom('not_sure')).toBeNull();
  });

  it('reads the three bearings clockwise from north', () => {
    expect(aspectDegreesFrom('east')).toBe(90);
    expect(aspectDegreesFrom('south')).toBe(180);
    expect(aspectDegreesFrom('west')).toBe(270);
  });

  it('offers not sure as one of the four answers rather than as a way out', () => {
    expect(ASPECT_ANSWERS).toContain('not_sure');
  });
});

describe('the sun figure', () => {
  it('is the six hours the design system states, and does not vary by bearing', () => {
    expect(ASSUMED_SUN_HOURS).toBe(6);
  });
});
