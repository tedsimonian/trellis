import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  defaultUnitPreferences,
  type ClimateCell,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { plantListGroups, shortlistRows, tickedRows } from './chosen';
import { shortlistFrom } from './facts';
import type { Shortlist } from './shortlist';

/**
 * What the gardener ticked, and where each screen has to draw it.
 *
 * The captain hit this on a real phone on 14 August 2026, setting a garden up in
 * mid-August: "if you select one from a list, it does not show up, it just shows
 * plant the ticked". Both halves of that sentence are a group this file settles.
 * The pick went into the answers and then had nowhere to be drawn, on either of
 * the two screens that draw a crop.
 *
 * Every fixture here is the real narrowing over the real curated catalogue and
 * the real derived Minneapolis cell, because the defect is about what that
 * narrowing does at a date rather than about a shape a test could invent.
 */

/** The real derived Minneapolis cell, which is what the seeded season carries. */
const MINNEAPOLIS: ClimateCell = loadSeason().climate;

/** The account settings that place decides, which is imperial and Fahrenheit. */
const UNITS = defaultUnitPreferences(loadSeason().spaces[0].location.country);

/** Every curated crop, which is what the app carries onto the phone. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * Everything a gardener says before the crops: one raised bed, sunny, for food.
 *
 * The same answers `use-onboarding.harness.ts` seeds the visual harness with and
 * `out-of-season.test.ts` narrows against, so a claim about what a gardener is
 * offered is made against the garden the pictures are taken of.
 */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: { location: loadSeason().spaces[0].location, climate: MINNEAPOLIS },
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 1,
  lengthBandId: lengthBands(UNITS.length)[1]?.id ?? '',
  widthBandId: lengthBands(UNITS.length)[0]?.id ?? '',
  depthBandId: depthBands(UNITS.length)[2]?.id ?? '',
  sunHours: '6h_to_8h',
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
};

/**
 * A day the shortlist still has something to offer, which is the spring it was
 * drawn for.
 */
const IN_SEASON = new Date('2027-04-15T00:00:00.000Z');

/**
 * Late enough that nothing in the catalogue can still be started.
 *
 * The same instant `out-of-season.test.ts` names, because it is the same claim
 * about the same catalogue and two dates would eventually disagree.
 */
const OUT_OF_SEASON = new Date('2026-11-20T00:00:00.000Z');

/**
 * The narrowing on a given day.
 *
 * @param at - The day the shortlist is asked on.
 * @returns The shortlist.
 * @throws {Error} When the answers above stop being enough to narrow with.
 */
function narrowingOn(at: Date): Shortlist {
  const shortlist = shortlistFrom(ANSWERED, UNITS, CATALOGUE, at);
  if (shortlist === null) throw new Error('The seeded answers no longer narrow anything.');
  return shortlist;
}

/** Every slug the narrowing knows about, in whichever group it put it. */
function slugsOf(rows: readonly { readonly crop: CropRecord }[]): readonly string[] {
  return rows.map((row) => row.crop.slug);
}

describe('late in the season, when every crop has run out of year', () => {
  it('offers nothing and puts every crop in the struggling group', () => {
    const shortlist = narrowingOn(OUT_OF_SEASON);
    expect(shortlist.offered).toHaveLength(0);
    expect(shortlist.offeredNothingBecause).toBe('nothing_left_to_sow');
    expect(shortlist.fits).toHaveLength(0);
    expect(shortlist.struggles.length).toBeGreaterThan(0);
  });

  it('moves a crop grown anyway into the ticked group, out of the one it came from', () => {
    const shortlist = narrowingOn(OUT_OF_SEASON);
    const grown = shortlist.struggles[0]?.crop.slug ?? '';
    const groups = plantListGroups(shortlist, [grown]);

    // The whole of the captain's first sentence. Before 2026-08-14 the ticked
    // group was built out of the fitting crops alone, so this crop was in no
    // group but the one it started in and the press changed nothing on screen.
    expect(slugsOf(groups.ticked)).toEqual([grown]);
    expect(slugsOf(groups.struggles)).not.toContain(grown);
  });

  it('carries that crop onto the shortlist, which had nothing else to draw', () => {
    const shortlist = narrowingOn(OUT_OF_SEASON);
    const grown = shortlist.struggles[0]?.crop.slug ?? '';

    // The second half of the sentence: "it just shows plant the ticked". The
    // count on the button was the only trace of the choice, because the
    // shortlist drew the offered rows and nothing else.
    expect(slugsOf(shortlistRows(shortlist, [grown]))).toEqual([grown]);
  });
});

describe('the three groups the plant list draws', () => {
  it('holds every crop the shortlist drew exactly once, whatever is ticked', () => {
    const shortlist = narrowingOn(IN_SEASON);
    const ticked = [shortlist.offered[0]?.crop.slug ?? '', shortlist.struggles[0]?.crop.slug ?? ''];
    const groups = plantListGroups(shortlist, ticked);
    const drawn = [
      ...slugsOf(groups.ticked),
      ...slugsOf(groups.fits),
      ...slugsOf(groups.struggles),
    ];

    // `scenario-plant-list.html` states this as arithmetic rather than as a
    // rule: "two ticked, thirty-one fitting and seven struggling comes to
    // forty". A crop counted in two groups would break the sum, and so would a
    // crop that fell out of the grouping between the two lists it came from.
    //
    // The sum is over what the shortlist drew rather than over the whole
    // catalogue, because `speakableIn` leaves out a crop the product could
    // build no sowing job for and such a crop is on none of the three lists it
    // hands over. See `silenced-sowing.test.ts` for what that leaves out and
    // why it gets no row rather than a refusal.
    const shown = new Set(
      [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles].map((row) => row.crop.slug),
    );

    expect(new Set(drawn).size).toBe(drawn.length);
    expect(new Set(drawn)).toStrictEqual(shown);
  });

  it('carries the sentence the shortlist gave a crop it offered', () => {
    const shortlist = narrowingOn(IN_SEASON);
    const offered = shortlist.offered[0];
    if (offered === undefined) throw new Error('The shortlist offered nothing in season.');
    const [ticked] = plantListGroups(shortlist, [offered.crop.slug]).ticked;

    // "The same sentence the shortlist gave. Never reworded, or it reads as a
    // different crop."
    expect(ticked?.reason).toBe(offered.reason);
  });

  it('draws a crop the shortlist offered in the order it was offered in', () => {
    const shortlist = narrowingOn(IN_SEASON);
    const offered = slugsOf(shortlist.offered);

    // Ticked in the reverse of the order they were seen in, so press order and
    // seen order cannot both be right. The card asks for the order they saw it.
    expect(slugsOf(tickedRows(shortlist, [...offered].reverse()))).toEqual(offered);
  });

  it('carries nothing extra onto the shortlist while every tick came off it', () => {
    const shortlist = narrowingOn(IN_SEASON);
    const offered = slugsOf(shortlist.offered);
    expect(slugsOf(shortlistRows(shortlist, offered))).toEqual(offered);
  });
});
