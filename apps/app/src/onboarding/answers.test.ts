import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  TIME_INVESTMENT_UNTIL_ASKED,
  WEEKLY_TIME_BUDGET_VALUES,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';

import {
  ABOVE_ANSWERS,
  ASPECT_ANSWERS,
  ASSUMED_SUN_HOURS,
  BESIDE_ANSWERS,
  NO_ANSWERS,
  TIME_BUDGET_OPENS_AT,
  answersAfter,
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
    // Two of them are lists rather than answers, and empty is the absence for
    // both: `picks` is what the gardener has ticked, and `routes` is how each of
    // those is started, which is one entry per pick and none before there are
    // any. Neither can be null, so neither can hold a default standing in for an
    // answer, which is what the sweep below is guarding.
    const lists = new Set(['picks', 'routes']);
    for (const [name, value] of Object.entries(NO_ANSWERS)) {
      if (lists.has(name)) continue;
      expect(value, name).toBeNull();
    }
    expect(NO_ANSWERS.picks).toEqual([]);
    expect(NO_ANSWERS.routes).toEqual([]);
  });
});

describe('the band the weekly question opens on', () => {
  it('is the lowest the catalogue declares, because an unanswered question falls to it', () => {
    // `data/enums/weekly_time_budget.yaml` is "ordered, low to high, because an
    // unanswered question falls to the lowest band", and this is the one reading
    // of that order in the app.
    expect(TIME_BUDGET_OPENS_AT).toBe(WEEKLY_TIME_BUDGET_VALUES[0]);
  });

  it('comes to the week a profile nobody has asked already stands at', () => {
    // It read the account's own default under another name until 11 September
    // 2026, when a profile stopped holding a band at all and started holding an
    // amount, a unit and a period. This is what that name was worth: a gardener
    // who presses on without ever opening the list records exactly the week an
    // unasked account holds, so nothing about the fall-through moved with it.
    expect(TIME_INVESTMENT_BY_WEEKLY_BAND[TIME_BUDGET_OPENS_AT]).toBe(TIME_INVESTMENT_UNTIL_ASKED);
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

/**
 * Reading a bearing back, which is the whole of what is left of this question.
 *
 * Nothing asks it since the captain's playtest of 5 September 2026, so nothing
 * writes an angle either, and the way in from an answer is gone with the screen
 * that offered one. A bed described before that day still carries a real
 * bearing, and the two surfaces that state one still read it, so what is tested
 * here is the reading rather than the writing.
 */
describe('which way a bed already described faces', () => {
  it('reads the four bearings back off degrees clockwise from north', () => {
    expect(bearingFromDegrees(0)).toBe('north');
    expect(bearingFromDegrees(90)).toBe('east');
    expect(bearingFromDegrees(180)).toBe('south');
    expect(bearingFromDegrees(270)).toBe('west');
  });

  it('keeps the vocabulary in compass order, with not sure last', () => {
    expect(ASPECT_ANSWERS).toEqual(['north', 'east', 'south', 'west', 'not_sure']);
  });

  it('keeps not sure one of the five answers rather than a way out', () => {
    expect(ASPECT_ANSWERS).toContain('not_sure');
  });

  // North stores nought degrees, which is an answer and a falsy one, so a reader
  // taking it with `||` would read it back as a bed nobody was asked about.
  it('tells a north-facing bed from a bed that was never asked', () => {
    expect(bearingFromDegrees(0)).toBe('north');
    expect(bearingFromDegrees(undefined)).toBeNull();
  });

  it('names no bearing for a space that was never asked, or answered off the compass', () => {
    expect(bearingFromDegrees(undefined)).toBeNull();
    expect(bearingFromDegrees(45)).toBeNull();
  });
});

describe('the sun figure', () => {
  it('is the six hours the design system states, and is what not sure plans at', () => {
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
    const before = {
      ...sized('DE'),
      containerKind: 'raised_bed',
      count: 3,
      sunHours: '6h_to_8h',
    };
    const moved = answersAfter(before as OnboardingAnswers, { place: placedIn('US') });
    expect(moved.containerKind).toBe('raised_bed');
    expect(moved.count).toBe(3);
    // An hour is an hour in both systems, which is why the sun band is not in
    // `unit-tokens.json` at all and why moving cannot cost this answer.
    expect(moved.sunHours).toBe('6h_to_8h');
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
