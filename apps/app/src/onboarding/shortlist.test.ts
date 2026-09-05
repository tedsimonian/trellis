import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  defaultUnitPreferences,
  type ClimateCell,
  type SpacePurpose,
  WEEKLY_TIME_BUDGET_VALUES,
  type WeeklyTimeBudget,
} from '@trellis/domain';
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
 * A cell with a season of a stated length, and nothing else worth reading.
 *
 * The frost bands are what make the length real: the growing season is counted
 * between the median last spring frost and the median first autumn one, so a
 * cell stating a length its own bands contradict would let a test pass against
 * arithmetic the product never does.
 *
 * @param days - How long the growing season is.
 * @returns The cell.
 */
function seasonOf(days: number): ClimateCell {
  const spring = 60;
  return {
    cell_key: `test,${String(days)}`,
    latitude: 45,
    longitude: -93,
    hardiness_zone: '5a',
    zone_source: 'derived',
    mean_annual_extreme_min_c: -28.8,
    last_spring_frost: {
      p10_day_of_year: spring - 5,
      p50_day_of_year: spring,
      p90_day_of_year: spring + 5,
    },
    first_autumn_frost: {
      p10_day_of_year: spring + days - 5,
      p50_day_of_year: spring + days,
      p90_day_of_year: spring + days + 5,
    },
    growing_season_days: days,
    soil_temp_10c_day_of_year: spring,
    source_note: 'Inline test fixture.',
    computed_at: '2026-08-13T00:00:00.000Z',
  };
}

/**
 * A season long enough that no crop runs past it and none runs out of year.
 *
 * Three hundred days from the first of March, which puts the first autumn frost
 * at the end of December: every curated crop fits inside it and every one of
 * them can still be started on the second of January.
 */
const LONG_SEASON = seasonOf(300);

/**
 * A bed that rules nothing out.
 *
 * Deep, sunny and long-seasoned on purpose: the point of these tests is what
 * purpose and time do, and a fact that struggled a crop out would confound
 * both.
 */
const GENEROUS: SpaceFacts = {
  exposure: 'outdoor',
  containers: [{ kind: 'raised_bed', depthCm: 60 }],
  sunHours: 8,
  climate: LONG_SEASON,
  // Two days into the year, so nothing is ever narrowed out by the date here.
  // What the date narrows out is `out-of-season.test.ts`, which is about that
  // and holds this one still.
  today: new Date('2027-01-02T00:00:00.000Z'),
};

/**
 * A catalogue with nothing in it that a bed for flowers would be offered.
 *
 * The empty-shortlist case has to be built rather than found: the catalogue
 * grew six flowers on 2026-08-12 and the test that proved an empty list had
 * been leaning on there being none. A filtered catalogue keeps that proof, and
 * keeps it however the catalogue grows next.
 */
const NOTHING_TO_LOOK_AT: readonly CropRecord[] = CATALOGUE.filter(
  (crop) => crop.crop_category !== 'flowering_annual' && crop.crop_category !== 'ornamental',
);

/** The shortlist for one pair of answers, over the real catalogue. */
function listFor(
  purpose: SpacePurpose,
  timeBudget: WeeklyTimeBudget,
  facts = GENEROUS,
  catalogue = CATALOGUE,
) {
  const input: ShortlistInput = {
    catalogue,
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
  // Every band the catalogue declares rather than three of them by name, which
  // is the shape `every-pick-sheet-label-fits-one-row.test.ts` already takes
  // over the same vocabulary. It named `ten_minutes`, `thirty_minutes` and
  // `hour_plus` until 5 September 2026, so the two the captain added that day
  // arrived with nothing measuring the figures `SHORTLIST_SIZE_BY_TIME_BUDGET`
  // gives them, and a sixth would arrive the same way.
  it('offers more crops at a wider band, holding the purpose still', () => {
    const lengths = WEEKLY_TIME_BUDGET_VALUES.map((band) => offeredSlugs('food', band).length);

    // Never narrower going up the catalogue's own order, and really wider across
    // the run: a table that gave every band one figure would pass the first
    // claim on its own and offer the same list to all five.
    expect(lengths).toStrictEqual([...lengths].sort((left, right) => left - right));
    expect(lengths.at(0)).toBeLessThan(Number(lengths.at(-1)));
  });

  it('offers the same crops in the same order, just fewer of them', () => {
    const widest = offeredSlugs('food', 'hour_plus');

    for (const band of WEEKLY_TIME_BUDGET_VALUES) {
      const offered = offeredSlugs('food', band);
      expect(offered).toStrictEqual(widest.slice(0, offered.length));
    }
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
    // them, whichever crops those turn out to be.
    const both = listFor('both', 'thirty_minutes');
    const trying = listFor('trying_it', 'thirty_minutes');
    expect(both.size).toBe(trying.size);
    expect(both.offered.length).toBe(trying.offered.length);
  });

  it('draws nothing rather than something wrong when the catalogue has none', () => {
    const flowers = listFor('flowers', 'hour_plus', GENEROUS, NOTHING_TO_LOOK_AT);
    expect(flowers.offered).toStrictEqual([]);
    // The escape route still holds every crop that grows here, which is the
    // whole reason a shortlist is allowed to be empty.
    expect(flowers.fits.length).toBeGreaterThan(0);
  });

  it('says the bed is for something else rather than that the week was full', () => {
    const [left] = listFor('flowers', 'hour_plus', GENEROUS, NOTHING_TO_LOOK_AT).fits;
    expect(left?.reason).toContain('you said this bed is for flowers');
  });
});

describe('what the bed itself rules out, which neither answer can change', () => {
  it('keeps a crop that needs more season than the place has off every list', () => {
    // A count of what is left rather than of the catalogue. `speakableIn` drops
    // a crop the product could build no sowing job for before the season is ever
    // read, so a claim pinned to `CATALOGUE.length` would be a claim about how
    // many records are curated. What matters is that nothing survives the season
    // check: every crop still drawn is on the struggles list and none of them is
    // offered. See `silenced-sowing.test.ts` for what is left out and why.
    const short = { ...GENEROUS, climate: seasonOf(30) };
    const list = listFor('trying_it', 'hour_plus', short);

    expect(list.offered).toStrictEqual([]);
    expect(list.fits).toStrictEqual([]);
    expect(list.struggles.length).toBeGreaterThan(0);
  });

  it('names the constraint and both numbers', () => {
    const crop = CATALOGUE.find((record) => record.sowing.days_to_maturity.max > 30);
    if (crop === undefined) throw new Error('No curated crop takes longer than 30 days.');
    const struggle = struggleFor(
      crop,
      { ...GENEROUS, climate: seasonOf(30) },
      (centimetres) => `${String(centimetres)} cm`,
      'a raised bed',
    );
    expect(struggle?.reason).toContain(String(crop.sowing.days_to_maturity.max));
    expect(struggle?.reason).toContain('you have 30');
  });

  it('turns a shallow container into a depth struggle, in the gardener own units', () => {
    const list = listFor('trying_it', 'hour_plus', {
      ...GENEROUS,
      containers: [{ kind: 'raised_bed', depthCm: 5 }],
    });
    const shallow = list.struggles.filter((row) => row.struggle?.kind === 'not_deep_enough');
    expect(shallow.length).toBeGreaterThan(0);
    expect(shallow[0]?.reason).toContain('5 cm');
  });
});

describe('the reason on a row', () => {
  it('never says the same distinguishing thing twice on one list', () => {
    // The first sentence and not the whole reason. A row whose sowing has not
    // opened carries a second sentence naming the day, and that day differs per
    // crop, so reading the whole caption would make two rows carrying one clause
    // look distinct and this claim would stop biting.
    const clauses = listFor('trying_it', 'hour_plus')
      .offered.map((row) => row.reason.split('. ')[0]?.split(', and ')[1])
      .filter((clause) => clause !== undefined);
    expect(clauses.length).toBeGreaterThan(1);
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
      facts: { ...GENEROUS, containers: [{ kind: 'raised_bed', depthCm: 5 }] },
      purpose: 'trying_it',
      timeBudget: 'hour_plus',
      depthOf: (centimetres) => `${String(centimetres)} cm`,
      containerName: 'a raised bed',
    });
    expect(METRIC.length).toBe('metric');
    expect(metricList.struggles.some((row) => row.reason.includes(' cm'))).toBe(true);
  });
});
