import type { CropRecord } from '@trellis/crop-schema/pure';
import { defaultUnitPreferences, type SpacePurpose, type WeeklyTimeBudget } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { shortlistFor, struggleFor, type ShortlistInput, type SpaceFacts } from './shortlist';

/**
 * The one rule the whole shortlist rests on: purpose changes what, time changes
 * how many.
 *
 * The design system states it in a line and the plan makes it a requirement, so
 * it is proved here by changing one and holding the other. A test that changed
 * both at once would pass whichever way round the module had them.
 */

const METRIC = defaultUnitPreferences('DE');

/** Every curated crop, which is the list the narrowing rule is given. */
const CATALOGUE: readonly CropRecord[] = Object.values(CROP_CATALOGUE);

/**
 * A bed that rules nothing out.
 *
 * Deep, sunny and long-seasoned on purpose: the point of these tests is what
 * purpose and time do, and a fact that struggled a crop out would confound
 * both.
 */
const GENEROUS: SpaceFacts = {
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  depthCm: 60,
  sunHours: 8,
  growingSeasonDays: 300,
};

/** The shortlist for one pair of answers, over the real catalogue. */
function listFor(purpose: SpacePurpose, timeBudget: WeeklyTimeBudget, facts = GENEROUS) {
  const input: ShortlistInput = {
    catalogue: CATALOGUE,
    facts,
    purpose,
    timeBudget,
    depthOf: (centimetres) => `${String(centimetres)} cm`,
    containerName: 'a raised bed',
  };
  return shortlistFor(input);
}

/** The slugs a shortlist offered, in the order it offered them. */
function offeredSlugs(purpose: SpacePurpose, timeBudget: WeeklyTimeBudget): readonly string[] {
  return listFor(purpose, timeBudget).offered.map((row) => row.crop.slug);
}

describe('time changes how many, and only how many', () => {
  it('offers more crops at a wider band, holding the purpose still', () => {
    const ten = offeredSlugs('food', 'ten_minutes');
    const thirty = offeredSlugs('food', 'thirty_minutes');
    const hour = offeredSlugs('food', 'hour_plus');
    expect(ten.length).toBeLessThan(thirty.length);
    expect(thirty.length).toBeLessThanOrEqual(hour.length);
  });

  it('offers the same crops in the same order, just fewer of them', () => {
    const hour = offeredSlugs('food', 'hour_plus');
    expect(offeredSlugs('food', 'ten_minutes')).toStrictEqual(hour.slice(0, 2));
    expect(offeredSlugs('food', 'thirty_minutes')).toStrictEqual(hour.slice(0, 4));
  });

  it('never lets the band change what a crop is eligible for', () => {
    const ten = listFor('food', 'ten_minutes');
    const hour = listFor('food', 'hour_plus');
    expect(ten.fits.map((row) => row.crop.slug)).toStrictEqual(
      hour.fits.map((row) => row.crop.slug),
    );
    expect(ten.struggles.map((row) => row.crop.slug)).toStrictEqual(
      hour.struggles.map((row) => row.crop.slug),
    );
  });
});

describe('purpose changes what, and only what', () => {
  it('offers nothing edible to a bed somebody wants flowers from', () => {
    for (const row of listFor('flowers', 'hour_plus').offered) {
      expect(row.crop.crop_category).toMatch(/^(flowering_annual|ornamental)$/u);
    }
  });

  it('offers nothing ornamental to a bed somebody wants food from', () => {
    for (const row of listFor('food', 'hour_plus').offered) {
      expect(row.crop.crop_category).not.toMatch(/^(flowering_annual|ornamental)$/u);
    }
  });

  it('holds the list length still while the purpose moves', () => {
    // Every purpose that has crops to offer offers the band's own number of
    // them. `flowers` is the exception today and is the honest empty result:
    // nothing curated is a flower, and padding the list would be the failure
    // the whole product is built to avoid.
    const both = listFor('both', 'thirty_minutes');
    const trying = listFor('trying_it', 'thirty_minutes');
    expect(both.size).toBe(trying.size);
    expect(both.offered.length).toBe(trying.offered.length);
  });

  it('draws nothing rather than something wrong when the catalogue has none', () => {
    const flowers = listFor('flowers', 'hour_plus');
    expect(flowers.offered).toStrictEqual([]);
    // The escape route still holds every crop that grows here, which is the
    // whole reason a shortlist is allowed to be empty.
    expect(flowers.fits.length).toBeGreaterThan(0);
  });

  it('says the bed is for something else rather than that the week was full', () => {
    const [left] = listFor('flowers', 'hour_plus').fits;
    expect(left?.reason).toContain('you said this bed is for flowers');
  });
});

describe('what the bed itself rules out, which neither answer can change', () => {
  it('keeps a crop that needs more season than the place has off every list', () => {
    const short = { ...GENEROUS, growingSeasonDays: 30 };
    const list = listFor('trying_it', 'hour_plus', short);
    expect(list.offered).toStrictEqual([]);
    expect(list.struggles.length).toBe(CATALOGUE.length);
  });

  it('names the constraint and both numbers', () => {
    const crop = CATALOGUE.find((record) => record.sowing.days_to_maturity.max > 30);
    if (crop === undefined) throw new Error('No curated crop takes longer than 30 days.');
    const struggle = struggleFor(
      crop,
      { ...GENEROUS, growingSeasonDays: 30 },
      (centimetres) => `${String(centimetres)} cm`,
      'a raised bed',
    );
    expect(struggle?.reason).toContain(String(crop.sowing.days_to_maturity.max));
    expect(struggle?.reason).toContain('you have 30');
  });

  it('turns a shallow container into a depth struggle, in the gardener own units', () => {
    const list = listFor('trying_it', 'hour_plus', { ...GENEROUS, depthCm: 5 });
    const shallow = list.struggles.filter((row) => row.struggle?.label === 'Not deep enough');
    expect(shallow.length).toBeGreaterThan(0);
    expect(shallow[0]?.reason).toContain('5 cm');
  });
});

describe('the reason on a row', () => {
  it('never says the same distinguishing thing twice on one list', () => {
    const clauses = listFor('trying_it', 'hour_plus')
      .offered.map((row) => row.reason.split(', and ')[1])
      .filter((clause) => clause !== undefined);
    expect(new Set(clauses).size).toBe(clauses.length);
  });

  it('carries the maturity clause on a crop that was left off', () => {
    const list = listFor('food', 'ten_minutes');
    const left = list.fits.find(
      (row) => !list.offered.some((on) => on.crop.slug === row.crop.slug),
    );
    expect(left?.reason).toMatch(/^(Ready in \d|\d+ to \d+ days after|[A-Z][a-z]+ weeks)/u);
  });

  it('writes the depth in the units it was handed', () => {
    const metricList = shortlistFor({
      catalogue: CATALOGUE,
      facts: { ...GENEROUS, depthCm: 5 },
      purpose: 'trying_it',
      timeBudget: 'hour_plus',
      depthOf: (centimetres) => `${String(centimetres)} cm`,
      containerName: 'a raised bed',
    });
    expect(METRIC.length).toBe('metric');
    expect(metricList.struggles.some((row) => row.reason.includes(' cm'))).toBe(true);
  });
});
