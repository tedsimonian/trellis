import { defaultUnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import {
  ASSUMED_SUN_HOURS,
  NO_ANSWERS,
  SUN_BOUNDARY,
  SUN_HOURS_ANSWERS,
  sunHoursAnswerFor,
  sunHoursFrom,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from './answers';
import { depthBands, lengthBands } from './bands';
import { SUN_HOURS_LABEL } from './copy';
import { shortlistFrom } from './facts';

/**
 * The bands the sun question offers, and the catalogue they were read off.
 *
 * The captain's rule of 25 August 2026 is that a gardener is never asked for a
 * figure they cannot know, so the question offers a small set of ranges and one
 * honest answer for somebody who has not watched the bed. What is worth holding
 * here is that the ranges are not round numbers somebody liked: each boundary is
 * a figure the curated records really turn on, exactly as `DEPTH_BANDS` is built
 * from the depths the catalogue decides something at.
 */

/** Every curated crop, which is what the app itself carries. */
const CATALOGUE = Object.values(CROP_CATALOGUE);

/** Metric, because nothing about an hour differs between the two systems. */
const UNITS = defaultUnitPreferences('DE');

/** The day the shortlist is asked on, which is early enough for a whole season. */
const APRIL = new Date('2027-04-15T00:00:00.000Z');

/** A raised bed in the seeded garden's own place, answered but for the sun. */
function bedWith(sunHours: SunHoursAnswer): OnboardingAnswers {
  return {
    ...NO_ANSWERS,
    place: { location: loadSeason().spaces[0].location, climate: loadSeason().climate },
    exposure: 'outdoor',
    containerKind: 'raised_bed',
    count: 1,
    lengthBandId: lengthBands(UNITS.length)[1]?.id ?? '',
    widthBandId: lengthBands(UNITS.length)[0]?.id ?? '',
    depthBandId: depthBands(UNITS.length)[2]?.id ?? '',
    sunHours,
    beside: 'open',
    above: 'open_sky',
    aspect: 'south',
    purpose: 'both',
    timeBudget: 'hour_plus',
  };
}

/** How many crops will grow in that bed at all, which is the long list. */
function fitsIn(sunHours: SunHoursAnswer): number {
  const shortlist = shortlistFrom(bedWith(sunHours), UNITS, CATALOGUE, APRIL);
  if (shortlist === null) throw new Error('Those answers no longer make a shortlist.');
  return shortlist.fits.length;
}

describe('where the boundaries came from', () => {
  it('turns on every figure the curated records turn on, and on no other', () => {
    // The one gate that fails the day a record is curated at some other figure.
    // A boundary this table does not carry would sit inside a band, so a
    // gardener answering that band would be planned either side of a decision
    // the catalogue really makes.
    const decidedAt = [...new Set(CATALOGUE.map((crop) => crop.suitability.sun_hours_min))].sort(
      (first, second) => first - second,
    );

    expect(decidedAt).toEqual([SUN_BOUNDARY.few, SUN_BOUNDARY.most, SUN_BOUNDARY.all]);
  });

  it('reads the middle boundary off the figure most of the catalogue asks for', () => {
    // Thirty-two of the thirty-five records, which is why the vague answer
    // takes it: it is the catalogue's own middle rather than a guess.
    const asking = CATALOGUE.filter(
      (crop) => crop.suitability.sun_hours_min === SUN_BOUNDARY.most,
    );

    expect(asking.length).toBeGreaterThan(CATALOGUE.length / 2);
    expect(ASSUMED_SUN_HOURS).toBe(SUN_BOUNDARY.most);
  });
});

describe('what a band plans with', () => {
  it('plans a closed band at its own middle, so the figure is inside what was said', () => {
    expect(sunHoursFrom('under_4h')).toBeLessThan(SUN_BOUNDARY.few);
    expect(sunHoursFrom('4h_to_6h')).toBeGreaterThan(SUN_BOUNDARY.few);
    expect(sunHoursFrom('4h_to_6h')).toBeLessThan(SUN_BOUNDARY.most);
    expect(sunHoursFrom('6h_to_8h')).toBeGreaterThan(SUN_BOUNDARY.most);
    expect(sunHoursFrom('6h_to_8h')).toBeLessThan(SUN_BOUNDARY.all);
  });

  it('plans the open band at its own boundary rather than above it', () => {
    // Understating is the safe direction: a crop planned short of its sun goes
    // onto the struggling list, where "Grow it anyway" stands on every row, and
    // one planned over it is offered as a crop that thrives and then fails in
    // the ground.
    expect(sunHoursFrom('over_8h')).toBe(SUN_BOUNDARY.all);
  });

  it('never claims more sun than the band above it', () => {
    const figures = SUN_HOURS_ANSWERS.filter((answer) => answer !== 'not_sure').map(sunHoursFrom);
    const climbing = [...figures].sort((first, second) => first - second);

    expect(figures).toEqual(climbing);
  });

  it('reads every figure back to the band it was offered under', () => {
    for (const answer of SUN_HOURS_ANSWERS) {
      expect(sunHoursAnswerFor(sunHoursFrom(answer))).toBe(answer);
    }
  });

  it('reads a garden planned before the question existed as the vague answer', () => {
    // Every space written before 25 August 2026 carries `ASSUMED_SUN_HOURS`,
    // which is exactly what `not_sure` means. Reading it as the band that holds
    // six would be the product telling those gardeners they had answered.
    expect(sunHoursAnswerFor(ASSUMED_SUN_HOURS)).toBe('not_sure');
  });

  it('holds a figure no band mints inside the band that contains it', () => {
    // A space can carry a figure this table never wrote: the seeded garden is
    // seven hours and a fixture is free to be any of them. The settings screen
    // still has to mark something, so the band it falls in is what it marks.
    expect(sunHoursAnswerFor(1)).toBe('under_4h');
    expect(sunHoursAnswerFor(4)).toBe('4h_to_6h');
    expect(sunHoursAnswerFor(6.5)).toBe('6h_to_8h');
    expect(sunHoursAnswerFor(14)).toBe('over_8h');
  });
});

describe('what each band leaves a gardener to grow', () => {
  it('plans a real garden for somebody who has not watched the bed', () => {
    // The rule every band set in this flow keeps: the vague answer is an answer
    // and not a skip, so it has to reach a shortlist rather than empty one.
    const shortlist = shortlistFrom(bedWith('not_sure'), UNITS, CATALOGUE, APRIL);

    expect(shortlist?.offered.length).toBeGreaterThan(0);
    expect(shortlist?.offeredNothingBecause).toBeNull();
    // The sun is what this band decides, so what it may not do is leave a crop
    // on the growing list that wants more of it than the band claims. Every
    // other narrowing on that list is somebody else's rule.
    const wanting = (shortlist?.fits ?? []).map((row) => row.crop.suitability.sun_hours_min);
    expect(Math.max(...wanting)).toBeLessThanOrEqual(ASSUMED_SUN_HOURS);
    expect(wanting).toContain(SUN_BOUNDARY.most);
  });

  it('offers the whole catalogue nothing less as the answer climbs', () => {
    expect(fitsIn('4h_to_6h')).toBeLessThanOrEqual(fitsIn('not_sure'));
    expect(fitsIn('not_sure')).toBeLessThanOrEqual(fitsIn('6h_to_8h'));
    expect(fitsIn('6h_to_8h')).toBeLessThanOrEqual(fitsIn('over_8h'));
  });

  it('leaves a bed under four hours nothing that thrives, and says so rather than lying', () => {
    // The least any curated record asks for is four hours, so this is the
    // honest answer rather than a hole: the crops are all still reachable
    // through the escape route, where every row carries "Grow it anyway".
    const shortlist = shortlistFrom(bedWith('under_4h'), UNITS, CATALOGUE, APRIL);

    expect(fitsIn('under_4h')).toBe(0);
    expect(shortlist?.offeredNothingBecause).toBe('nothing_curated');
    expect(shortlist?.struggles.length).toBeGreaterThan(0);
  });
});

describe('the words the bands are offered in', () => {
  it('names a band for the boundaries it really plans against', () => {
    for (const boundary of Object.values(SUN_BOUNDARY)) {
      expect(Object.values(SUN_HOURS_LABEL).join(' ')).toContain(String(boundary));
    }
  });

  it('gives every band its own words', () => {
    expect(new Set(Object.values(SUN_HOURS_LABEL)).size).toBe(SUN_HOURS_ANSWERS.length);
  });
});
