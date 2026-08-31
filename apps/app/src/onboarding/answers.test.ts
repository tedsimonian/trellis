import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';

import {
  ABOVE_ANSWERS,
  ASPECT_ANSWERS,
  ASSUMED_SUN_HOURS,
  BESIDE_ANSWERS,
  NO_ANSWERS,
  answersAfter,
  aspectDegreesFrom,
  bearingFromDegrees,
  shadeLevelFrom,
  systemOf,
  type AboveAnswer,
  type OnboardingAnswers,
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
    // Three of them are lists rather than answers, and empty is the absence for
    // all three: `picks` is what the gardener has ticked, `routes` is how each of
    // those is started, which is one entry per pick and none before there are
    // any, and `growing` is what they named as already in the container. None
    // can be null, so none can hold a default standing in for an answer, which
    // is what the sweep below is guarding.
    const lists = new Set(['picks', 'routes', 'growing']);
    for (const [name, value] of Object.entries(NO_ANSWERS)) {
      if (lists.has(name)) continue;
      expect(value, name).toBeNull();
    }
    expect(NO_ANSWERS.picks).toEqual([]);
    expect(NO_ANSWERS.routes).toEqual([]);
    expect(NO_ANSWERS.growing).toEqual([]);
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

  it('reads the four bearings clockwise from north', () => {
    expect(aspectDegreesFrom('north')).toBe(0);
    expect(aspectDegreesFrom('east')).toBe(90);
    expect(aspectDegreesFrom('south')).toBe(180);
    expect(aspectDegreesFrom('west')).toBe(270);
  });

  it('offers the four bearings in compass order, and not sure last', () => {
    expect(ASPECT_ANSWERS).toEqual(['north', 'east', 'south', 'west', 'not_sure']);
  });

  it('offers not sure as one of the five answers rather than as a way out', () => {
    expect(ASPECT_ANSWERS).toContain('not_sure');
  });

  it('reads a stored bearing back as the answer that wrote it', () => {
    for (const answer of ['north', 'east', 'south', 'west'] as const) {
      expect(bearingFromDegrees(aspectDegreesFrom(answer) ?? undefined)).toBe(answer);
    }
  });

  // North stores nought degrees, which is an answer and a falsy one, so a reader
  // taking it with `||` would read it back as a bed nobody was asked about.
  it('tells a north-facing bed from a bed that was never asked', () => {
    expect(aspectDegreesFrom('north')).not.toBeNull();
    expect(bearingFromDegrees(0)).toBe('north');
    expect(bearingFromDegrees(undefined)).toBeNull();
  });

  it('names no bearing for a space that was never asked, or answered off the compass', () => {
    expect(bearingFromDegrees(undefined)).toBeNull();
    expect(bearingFromDegrees(45)).toBeNull();
  });
});

describe('the sun figure', () => {
  it('is the six hours the design system states, and does not vary by bearing', () => {
    expect(ASSUMED_SUN_HOURS).toBe(6);
  });
});

/** A real derived cell, because a place has to carry one and none of this reads it. */
const CLIMATE = loadSeason().climate;

/** A place in a country, with nothing else about it that matters here. */
function placedIn(country: string): OnboardingAnswers['place'] {
  return {
    location: {
      label: 'Anywhere',
      latitude: 0,
      longitude: 0,
      timezone: 'UTC',
      country,
      source: 'manual',
    },
    climate: CLIMATE,
  };
}

/** Answers with three sizes on them, stated in whatever the place implies. */
function sized(country: string): OnboardingAnswers {
  return {
    ...NO_ANSWERS,
    place: placedIn(country),
    lengthBandId: '1m-2m',
    widthBandId: 'under-1m',
    depthBandId: '20cm-30cm',
  };
}

describe('a size the new place cannot read', () => {
  it('is forgotten when the gardener moves to the other unit system', () => {
    // Germany states a bed in metres and the United States states it in feet,
    // and the two band tables share no id at all. Keeping the metric ids would
    // leave `bandById` handing back the shallowest imperial band, so the
    // product would plan against a bed under four inches deep without ever
    // having been told so.
    const moved = answersAfter(sized('DE'), { place: placedIn('US') });
    expect(moved.lengthBandId).toBeNull();
    expect(moved.widthBandId).toBeNull();
    expect(moved.depthBandId).toBeNull();
  });

  it('is kept when the gardener moves to another country on the same system', () => {
    const moved = answersAfter(sized('DE'), { place: placedIn('FR') });
    expect(moved.lengthBandId).toBe('1m-2m');
    expect(moved.depthBandId).toBe('20cm-30cm');
  });

  it('is kept when the answer has nothing to do with where they live', () => {
    const moved = answersAfter(sized('US'), { count: 2 });
    expect(moved.depthBandId).toBe('20cm-30cm');
    expect(moved.count).toBe(2);
  });

  it('keeps everything that is true in either system', () => {
    const before = { ...sized('DE'), containerKind: 'raised_bed', count: 3, above: 'open_sky' };
    const moved = answersAfter(before as OnboardingAnswers, { place: placedIn('US') });
    expect(moved.containerKind).toBe('raised_bed');
    expect(moved.count).toBe(3);
    expect(moved.above).toBe('open_sky');
  });

  it('says nothing about the system before there is a place', () => {
    expect(systemOf(NO_ANSWERS)).toBeNull();
    // The first place a gardener gives cannot be a move, so nothing is dropped.
    const first = answersAfter(
      { ...NO_ANSWERS, depthBandId: '20cm-30cm' },
      {
        place: placedIn('US'),
      },
    );
    expect(first.depthBandId).toBe('20cm-30cm');
  });
});
